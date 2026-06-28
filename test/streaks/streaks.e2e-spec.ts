import request from 'supertest';
import { registerSocialUser } from '../helpers/auth';
import { createTestApp, TestAppContext } from '../helpers/create-test-app';
import { asSuccess } from '../helpers/envelope';

describe('Streaks (/v1/streaks)', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('records plays and reflects them in summary + activity', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const server = ctx.app.getHttpServer();

    await request(server)
      .post('/v1/streaks/record')
      .set(bearer(user.accessToken))
      .expect(200);
    const rec = await request(server)
      .post('/v1/streaks/record')
      .set(bearer(user.accessToken))
      .expect(200);

    const summary = asSuccess<{
      currentStreak: number;
      bestStreak: number;
      daysPlayed: number;
      totalGames: number;
      xp: number;
    }>(rec.body);
    expect(summary.data.totalGames).toBe(2);
    expect(summary.data.daysPlayed).toBe(1);
    expect(summary.data.currentStreak).toBe(1);
    expect(summary.data.bestStreak).toBe(1);
    expect(summary.data.xp).toBe(20);

    const act = await request(server)
      .get('/v1/streaks/activity?page=1')
      .set(bearer(user.accessToken))
      .expect(200);
    const page = asSuccess<{
      items: { date: string; count: number }[];
      page: number;
      monthsPerPage: number;
      hasNext: boolean;
    }>(act.body);
    expect(page.data.page).toBe(1);
    expect(page.data.monthsPerPage).toBe(3);
    expect(page.data.items).toHaveLength(1);
    expect(page.data.items[0].count).toBe(2);
  });

  it('starts empty for a fresh user (no fabricated data)', async () => {
    const user = await registerSocialUser(ctx.app.getHttpServer());
    const res = await request(ctx.app.getHttpServer())
      .get('/v1/streaks/summary')
      .set(bearer(user.accessToken))
      .expect(200);
    const summary = asSuccess<{
      currentStreak: number;
      daysPlayed: number;
      totalGames: number;
    }>(res.body);
    expect(summary.data.daysPlayed).toBe(0);
    expect(summary.data.totalGames).toBe(0);
    expect(summary.data.currentStreak).toBe(0);
  });

  it('requires authentication', async () => {
    await request(ctx.app.getHttpServer())
      .get('/v1/streaks/summary')
      .expect(401);
  });
});
