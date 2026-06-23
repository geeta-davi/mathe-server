import request from 'supertest';
import { createTestApp, TestAppContext } from './helpers/create-test-app';
import { asSuccess } from './helpers/envelope';

describe('App + health', () => {
  let ctx: TestAppContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('GET / returns the banner wrapped in the success envelope', async () => {
    const res = await request(ctx.app.getHttpServer()).get('/').expect(200);
    const body = asSuccess<string>(res.body);

    expect(body.data).toBe('MathBooster API');
    expect(body.meta.requestId).toEqual(expect.any(String));
    expect(body.meta.requestId.length).toBeGreaterThan(0);
    expect(body.meta.timestamp).toEqual(expect.any(String));
    expect(res.headers['x-request-id']).toBe(body.meta.requestId);
  });

  it('GET /v1/health returns {status:ok} (URI versioning + envelope)', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/v1/health')
      .expect(200);
    const body = asSuccess<{ status: string }>(res.body);

    expect(body.data.status).toBe('ok');
    expect(body.meta.requestId).toEqual(expect.any(String));
    expect(res.headers['x-request-id']).toBe(body.meta.requestId);
  });

  it('echoes an inbound x-request-id', async () => {
    const res = await request(ctx.app.getHttpServer())
      .get('/v1/health')
      .set('x-request-id', 'fixed-req-id-123')
      .expect(200);
    expect(res.headers['x-request-id']).toBe('fixed-req-id-123');
    expect(asSuccess(res.body).meta.requestId).toBe('fixed-req-id-123');
  });
});
