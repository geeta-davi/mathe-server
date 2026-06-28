# mb-server — MathBooster backend

NestJS 11 + TypeScript + PostgreSQL (TypeORM) + Redis (sessions). See the root
`../CLAUDE.md` for the product goal and feature roadmap. This file is the backend's
working conventions.

**Current state: infra foundation + onboarding backend + first feature (streaks).**
Built: infra (config, logging, envelopes, exception filter, Postgres, Redis),
**Google social auth** (extensible registry — Apple next), **Redis-backed sessions**
(refresh rotation + reuse-detection + instant logout), **user profile/username**
onboarding, **Cloudflare R2 avatar storage** (presigned uploads; `console` driver
stub for dev/test), and **daily streaks/activity** (per-user, per-day games-played →
calendar + summary). Feature modules (learn, notifications, battle) come later.

### Onboarding endpoints
- `POST /v1/auth/social/:provider` (+ `/v1/auth/google` alias), `POST /v1/auth/refresh`, `POST /v1/auth/logout`, `GET /v1/auth/me`
- `POST /v1/auth/guest` `{ deviceId }` — anonymous "explore as guest" (find-or-create a device-keyed `User{ isGuest:true }`, onboarding pre-skipped). `POST /v1/auth/guest/upgrade` `{ provider, idToken }` (auth'd as the guest) — links a social identity: a **new** account links in place (`outcome:'linked'`, data kept); an **existing** one signs into it and discards the guest (`outcome:'switched_existing'`).
- `GET /v1/me`, `PATCH /v1/me/profile` (displayName/username/avatarUrl), `POST /v1/me/onboarding/skip`, `POST /v1/me/avatar/upload-url`
- `GET /v1/users/check-username?username=` → `{ available, reason? }`

Auth: end-users are social-only (no password) **or anonymous guests**; identity = `AuthIdentity (provider, providerUserId)` — a guest's `provider` is `device` and `providerUserId` is a client device id (not token-verified, so it's not in the social registry). `User.isGuest` is exposed on the profile. `username`/`email` are citext-unique. The avatar flow returns a presigned R2 PUT URL; the client uploads direct to R2, then PATCHes the (own-bucket, HEAD-verified) `avatarUrl`.

> **Prod migration:** the `is_guest` column + the `device` value on `auth_provider_enum` are auto-applied by dev `synchronize`; generate a migration before any non-synchronize deploy.

### Streaks endpoints (`src/streaks/`)

Per-user daily activity. Entity `UserActivity` (`user_activities`): `userId`,
`activityDate` (`date`), `gameCount` — one sparse row per active **local** day, with
a unique composite index `(user_id, activity_date)` that also backs the range scan.

- `POST /v1/streaks/record` — timezone-aware **atomic upsert-increment** of *today's*
  games count (`INSERT … ON CONFLICT … game_count + 1`); returns the summary. **This
  is the game→streak integration point: call it when a user completes a game/drill
  (record-after-game).** It is NOT wired to any caller yet (no playable game exists).
- `GET /v1/streaks/summary` — `currentStreak` (consecutive days ending today/yesterday),
  `bestStreak`, `daysPlayed`, `totalGames`, `xp` (= `totalGames * 10`, a placeholder
  rule until a real XP system exists — derived from real plays, not fabricated).
- `GET /v1/streaks/activity?page=&monthsPerPage=3` — **month-window** pagination, not
  row-offset: page 1 = the most recent `monthsPerPage` months, page 2 the previous
  window, etc. Returns sparse active-day rows in the window; `hasNext` is true while
  the window is still after the user's account-creation month (bounds infinite scroll,
  no `COUNT(*)`). Reuses `PaginationQueryDto`'s `page` only — `pageSize` is unused.

`user_activities` auto-creates via dev `synchronize`; **migration still pending**
(the repo has no migrations yet) — same caveat as the `is_guest` note above.

### Plan / monetization

`User.isPaid` (boolean, default false) is the free/pro flag — exposed on the profile,
gates ads on the client. **Pro is granted server-side by the payment webhook**, not an
admin or user endpoint: the payment provider (App Store / Play receipt · Stripe ·
RevenueCat) posts a purchase event → **verify the signature/receipt** → call
`UsersService.setPaid(userId, true)` (the single `isPaid` writer). The webhook
controller isn't built yet — when adding it, mount a **public** route that verifies the
provider signature *before* `setPaid` (and handle refunds/expiry → `setPaid(false)`).
For local testing flip it directly: `UPDATE users SET is_paid = true WHERE email = '…';`.
Also roadmap: AdMob **server-side verification (SSV)** to grant rewarded-ad rewards
(e.g. streak freeze) from a signed AdMob callback rather than trusting the client.

## Run it locally

Prereqs: a running Postgres **and Redis**.

```bash
cp .env.example .env          # adjust DB_USERNAME / DB_PASSWORD; STORAGE_DRIVER=console for dev
createdb mb_server            # dev DB
createdb mb_server_test       # e2e test DB (name MUST end in _test)
# Extensions (dev synchronize won't create them; e2e global-setup does):
psql mb_server -c 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; CREATE EXTENSION IF NOT EXISTS citext;'
npm install
npm run start:dev             # http://localhost:4000  (DB_SYNCHRONIZE=true auto-builds schema in dev)
```

Avatars use `STORAGE_DRIVER=console` (fake URLs) until you set the Cloudflare R2
vars (`R2_*` + `STORAGE_DRIVER=r2`): an R2 bucket + API token + public domain + CORS.

Quick checks: `GET /v1/health` → `{"data":{"status":"ok"},"meta":{...}}`; API docs at
`GET /docs`.

## Test it

```bash
npm test            # jest --config ./test/jest-e2e.json  (serial: maxWorkers 1)
npm run typecheck   # tsc --noEmit
npm run lint        # eslint --fix
```

E2E uses real Postgres + Redis. `test/helpers/set-test-env.ts` pins the suite to
`mb_server_test` + `REDIS_DB=15` + `STORAGE_DRIVER=console`; `global-setup.ts`
**rebuilds the schema once** and **hard-guards** that the DB name ends in `_test`
AND `REDIS_DB===15` (it drops the schema — protects dev). `createTestApp()` boots
the full app with the real `GoogleAuthProvider` swapped for a deterministic stub
(`makeGoogleToken({sub,...})`); `registerSocialUser(server)` mints a logged-in
user. Suites cover health/errors, auth (login/session), users (check-username,
profile), and storage (avatar upload-url).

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
