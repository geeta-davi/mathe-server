import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types';
import { GoogleAuthProvider } from '../../src/auth/social/providers/google-auth.provider';
import { AppModule } from '../../src/app.module';
import { applyGlobalConfig } from '../../src/config/apply-global-config';
import { fakeGoogleProvider } from './google-stub';

export interface TestAppContext {
  app: INestApplication<App>;
  close: () => Promise<void>;
}

/**
 * Boot the full AppModule for e2e, swapping the real GoogleAuthProvider for a
 * deterministic stub (the SOCIAL_AUTH_PROVIDERS factory injects GoogleAuth-
 * Provider, so overriding it re-wires the registry too). Storage uses the console
 * driver via env (set-test-env.ts) — no override needed.
 */
export async function createTestApp(): Promise<TestAppContext> {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(GoogleAuthProvider)
    .useValue(fakeGoogleProvider)
    .compile();

  const app: INestApplication<App> = moduleFixture.createNestApplication({
    bufferLogs: true,
  });

  applyGlobalConfig(app);
  await app.init();

  return {
    app,
    close: () => app.close(),
  };
}
