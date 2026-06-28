import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import {
  type ActivityPageView,
  presentActivityDay,
  type StreakSummaryView,
} from './activity-view';
import { ActivityQueryDto } from './dto/activity-query.dto';
import { UserActivity } from './entities/user-activity.entity';

@Injectable()
export class StreaksService {
  constructor(
    @InjectRepository(UserActivity)
    private readonly activities: Repository<UserActivity>,
    private readonly users: UsersService,
  ) {}

  /**
   * Record one game played "today" (in the user's timezone). Atomic
   * upsert-increment so concurrent plays can't lose a count.
   */
  async record(userId: string): Promise<StreakSummaryView> {
    const user = await this.users.getById(userId);
    const today = localDate(new Date(), user.timezone);
    await this.activities.query(
      `INSERT INTO user_activities (user_id, activity_date, game_count)
       VALUES ($1, $2, 1)
       ON CONFLICT (user_id, activity_date)
       DO UPDATE SET game_count = user_activities.game_count + 1, updated_at = now()`,
      [userId, today],
    );
    return this.computeSummary(userId, today);
  }

  async getSummary(userId: string): Promise<StreakSummaryView> {
    const user = await this.users.getById(userId);
    return this.computeSummary(userId, localDate(new Date(), user.timezone));
  }

  /** A month-window page of activity (most-recent window = page 1). */
  async getActivity(
    userId: string,
    query: ActivityQueryDto,
  ): Promise<ActivityPageView> {
    const user = await this.users.getById(userId);
    const { page, monthsPerPage } = query;

    const currentIdx = monthIndex(localDate(new Date(), user.timezone));
    const endIdx = currentIdx - (page - 1) * monthsPerPage;
    const startIdx = endIdx - (monthsPerPage - 1);
    const rangeStart = firstDayOfMonth(startIdx);
    const rangeEnd = lastDayOfMonth(endIdx);

    const rows = await this.activities.find({
      where: { userId, activityDate: Between(rangeStart, rangeEnd) },
      select: { activityDate: true, gameCount: true },
      order: { activityDate: 'ASC' },
    });

    // Older data exists only back to the account-creation month (bounds scroll).
    const accountIdx = monthIndex(localDate(user.createdAt, user.timezone));
    return {
      items: rows.map(presentActivityDay),
      page,
      monthsPerPage,
      hasNext: startIdx > accountIdx,
      rangeStart,
      rangeEnd,
    };
  }

  private async computeSummary(
    userId: string,
    today: string,
  ): Promise<StreakSummaryView> {
    const rows = await this.activities.find({
      where: { userId },
      select: { activityDate: true, gameCount: true },
      order: { activityDate: 'DESC' },
    });

    const daysPlayed = rows.length;
    const totalGames = rows.reduce((sum, r) => sum + r.gameCount, 0);
    const active = new Set(rows.map((r) => r.activityDate));

    // Current streak: consecutive days ending today — or yesterday, so a day
    // you haven't played *yet* doesn't read as broken until it actually lapses.
    let currentStreak = 0;
    let cursor = active.has(today) ? today : addDays(today, -1);
    while (active.has(cursor)) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }

    // Best streak: the longest run of consecutive active days, ever.
    let bestStreak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const day of [...active].sort()) {
      run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
      if (run > bestStreak) bestStreak = run;
      prev = day;
    }

    return {
      currentStreak,
      bestStreak,
      daysPlayed,
      totalGames,
      xp: totalGames * 10,
    };
  }
}

// --- Pure date helpers (date-only strings; timezone-aware "today"). ---

/** `YYYY-MM-DD` for a Date in the given IANA timezone (UTC fallback). */
function localDate(d: Date, tz: string | null): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz ?? 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

/** Absolute month number (year*12 + month) for ordering/window math. */
function monthIndex(dateStr: string): number {
  const [y = '0', m = '1'] = dateStr.split('-');
  return Number(y) * 12 + (Number(m) - 1);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function firstDayOfMonth(idx: number): string {
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}-01`;
}

function lastDayOfMonth(idx: number): string {
  const y = Math.floor(idx / 12);
  const m = idx % 12;
  const day = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${pad(m + 1)}-${pad(day)}`;
}

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
