import {
  Body,
  Controller,
  Get,
  INestApplication,
  Module,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsEmail } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types';
import { LoggerModule } from '../../src/common/logger/logger.module';
import { applyGlobalConfig } from '../../src/config/apply-global-config';
import { ClsConfigModule } from '../../src/config/cls.config';
import { HttpModule } from '../../src/config/http.config';
import { asError } from '../helpers/envelope';

class DummyDto {
  @IsEmail()
  email!: string;
}

@Controller({ path: '__test', version: '1' })
class ErrorsController {
  @Get('boom')
  boom(): never {
    throw new Error('synthetic non-http error');
  }

  @Post('validate')
  validate(@Body() dto: DummyDto): { email: string } {
    return { email: dto.email };
  }
}

@Module({
  imports: [ClsConfigModule, LoggerModule, HttpModule],
  controllers: [ErrorsController],
})
class ErrorsTestModule {}

describe('error envelopes', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [ErrorsTestModule],
    }).compile();
    app = moduleFixture.createNestApplication({ bufferLogs: true });
    applyGlobalConfig(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns a 500 envelope, masks internals, and matches x-request-id', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/__test/boom')
      .expect(500);
    const body = asError(res.body);

    expect(body).toMatchObject({
      statusCode: 500,
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      meta: { path: '/v1/__test/boom' },
    });
    expect(body.error.message).not.toMatch(/synthetic/);
    expect(res.headers['x-request-id']).toBe(body.meta.requestId);
  });

  it('maps a bad DTO to a 400 VALIDATION_ERROR envelope with details', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/__test/validate')
      .send({ email: 'not-an-email' })
      .expect(400);
    const body = asError(res.body);

    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(body.error.details)).toBe(true);
  });

  it('rejects unknown properties (whitelist + forbidNonWhitelisted)', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/__test/validate')
      .send({ email: 'a@b.com', sneaky: 'x' })
      .expect(400);
    expect(asError(res.body).error.code).toBe('VALIDATION_ERROR');
  });
});
