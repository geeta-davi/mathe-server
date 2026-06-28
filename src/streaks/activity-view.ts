import { UserActivity } from './entities/user-activity.entity';

/** One active day in the calendar (rest days are simply absent). */
export interface ActivityDayView {
  date: string; // YYYY-MM-DD
  count: number;
}

/** Headline streak stats for the header pills + summary cards. */
export interface StreakSummaryView {
  currentStreak: number;
  bestStreak: number;
  daysPlayed: number;
  totalGames: number;
  /** Derived from real plays (10 per game) until a dedicated XP system exists. */
  xp: number;
}

/** A month-window page of activity, with a cursor-less `hasNext` for older data. */
export interface ActivityPageView {
  items: ActivityDayView[];
  page: number;
  monthsPerPage: number;
  hasNext: boolean;
  rangeStart: string;
  rangeEnd: string;
}

export function presentActivityDay(
  a: Pick<UserActivity, 'activityDate' | 'gameCount'>,
): ActivityDayView {
  return { date: a.activityDate, count: a.gameCount };
}
