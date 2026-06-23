# mb-server — MathBooster backend

NestJS 11 + TypeScript + PostgreSQL (TypeORM). See the root `../CLAUDE.md` for the
product goal and feature roadmap. This file is the backend's working conventions.

**Current state: infrastructure + error-handling foundation only.** No API
endpoints yet beyond `/v1/health` — Redis, auth, and feature modules are added in
later passes. When you add a feature, follow the conventions below.

## Run it locally

Prereqs: a running Postgres.

```bash
cp .env.example .env          # adjust DB_USERNAME / DB_PASSWORD for your machine
createdb mb_server            # dev DB
createdb mb_server_test       # e2e test DB (name MUST end in _test)
npm install
npm run start:dev             # http://localhost:3000  (DB_SYNCHRONIZE=true auto-builds schema in dev)
```

Quick checks: `GET /v1/health` → `{"data":{"status":"ok"},"meta":{...}}`; API docs at
`GET /docs`.

## Test it

```bash
npm test            # jest --config ./test/jest-e2e.json  (serial: maxWorkers 1)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint --fix
```

E2E uses a real Postgres. `test/helpers/set-test-env.ts` overrides the suite to
`mb_server_test`; `test/helpers/global-setup.ts` **rebuilds the schema once** and
has a **hard guard** that refuses to run unless the DB name ends in `_test` (it
drops the schema — this protects the dev DB).
Boot the app for a test with `createTestApp()`. Current suites: `app.e2e-spec.ts`
(health + envelope) and `system/errors.e2e-spec.ts` (500 + validation envelopes).

## Conventions (follow these when adding a feature)

- **Feature-module layout**: one folder per vertical with `entities/`,
  `*.service.ts`, `*.controller.ts`, `dto/`, `*.module.ts`, a `*-profile.ts`
  presenter, and e2e specs in `test/<area>/*.e2e-spec.ts`. Register entities with
  `TypeOrmModule.forFeature([...])` (no central registry — `autoLoadEntities`).
- **Entities** extend `common/entities/base.entity.ts` (uuid `id`, `createdAt`,
  `updatedAt`, soft-delete `deletedAt`). Columns are snake_case via
  `SnakeNamingStrategy`. Partial-unique indexes use `where: 'deleted_at IS NULL'`.
- **Responses are auto-enveloped** by `ResponseInterceptor`: return plain data and
  the client gets `{ data, meta:{ requestId, timestamp } }`. Never build the
  envelope yourself.
- **Errors**: `throw new AppException({ code, message, details? }, status)`. The
  global `AllExceptionsFilter` renders `{ statusCode, error:{code,message,details?},
  meta:{requestId,timestamp,path} }`. Use SCREAMING_SNAKE error codes; document
  them on routes with `@ApiErrorResponse({ status, code })`.
- **Validation**: DTOs use `class-validator`; the global pipe is
  `whitelist + forbidNonWhitelisted + transform`. Bad input → `400 VALIDATION_ERROR`.
- **Versioning**: URI, default `v1`. Controllers set `@Controller({ path, version: '1' })`.
- **Config**: add new env vars to `config/env.validation.ts` (joi schema **and**
  the `EnvVars` interface). Read them with `config.get('X', { infer: true })`.
- **Logging**: inject `AppLogger`; pass a structured object + a context string,
  e.g. `logger.log({ event: 'x.y', id }, 'Context')`. Request-ids are attached
  automatically via CLS.
- **Seeds/migrations**: `npm run migration:generate|run|revert|show` (CLI uses
  `database/data-source.ts`). Add a `database/seeds/` script + a `db:seed` npm
  script when a feature needs seeding.

## Mirrors sm-server

Patterns (envelopes, exception filter, CLS request-ids, config/env validation,
TypeORM setup, e2e harness with `_test`-DB guards) are lifted from
`/Users/vickysangwan/Documents/learn/sm-server`. When adding Redis, auth, etc.
later, that service's `redis`/`auth-core`/`sessions`/social-provider-registry
patterns are the reference.
