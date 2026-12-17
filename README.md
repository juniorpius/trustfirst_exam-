# TrustFirst Lite

**Online Seller Verification and Fraud Reporting System**  
**Verify Before You Pay.**

Rwanda Polytechnic – Kigali College · API Development (ITLAD701) · Final Practical Project · 50 marks.

TrustFirst Lite helps buyers inspect a seller's recorded review status, keep purchase records and submit private complaints. Administrators manually review businesses and complaints. A verified status records a review; it does **not** guarantee honesty. Social accounts and payment references are user-declared. A complaint does not establish fraud.

## Start the configured project

The current workspace has a private `.env` configured for the supplied Neon database. Its initial migration and fictional demonstration seed have been applied. Passwords were generated locally and are stored only in `.env`.

```powershell
cd E:\api_exam
npm run start:dev
```

Open [Swagger UI](http://localhost:3000/api/docs). API base: `http://localhost:3000/api/v1`. [Health](http://localhost:3000/api/v1/health) and [OpenAPI JSON](http://localhost:3000/api/docs-json) are public.

| Account       | Email                     | Password source in your private `.env` |
| ------------- | ------------------------- | -------------------------------------- |
| Administrator | `ADMIN_EMAIL` from `.env` | `ADMIN_PASSWORD`                       |
| Seller: Pius  | `pius@trustfirst.test`    | `DEMO_SELLER_PASSWORD`                 |
| Buyer: Kevine | `kevine@trustfirst.test`  | `DEMO_BUYER_PASSWORD`                  |

Log in with `POST /auth/login`, copy `accessToken`, then click **Authorize** in Swagger. Paste the token alone. When changing roles, log in again and replace the saved token. Swagger authorization persists in the browser; use **Logout** in Authorize when finished on a shared computer.

The verified fictional business is **Pius Phones**, Kigali, with two declared social accounts. Do not call the example phone number or treat the social handles as proof of a real business. All assessment data is fictional.

## Install on another computer

Requirements: Node.js satisfying `>=22.12 <26`, npm, and PostgreSQL (local or Neon). This repository pins Prisma CLI, client and PostgreSQL adapter to **7.10.1** and uses NestJS **11**, TypeScript **5.9**, Jest and Supertest. `package-lock.json` fixes the installed dependency versions. The `prisma-client` generator writes CommonJS-compatible TypeScript into ignored `src/generated/prisma`. The direct CLI datasource and seed command are configured in `prisma.config.ts`; runtime connections use `@prisma/adapter-pg` in `src/prisma/adapter.ts`. Generate the client before building and keep all Prisma packages on the same version. See [Prisma 7 generators](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators) and [Prisma 7 configuration](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7).

Prisma's configuration dependency `effect` is pinned through a scoped override to compatible **3.22.1** to avoid an advisory affecting earlier releases. Keep that override until the upstream dependency includes the fix. TLS connections validate the database certificate, enable channel binding, and use a bounded connection pool with a 15-second connection timeout.

The final runtime audit (`npm audit --omit=dev`) reports no advisories. The full development-tool audit still reports moderate `minimatch` advisories through the Nest CLI/Jest dependency trees. These tools process this trusted project's file patterns, not API requests; resolving those requires upstream major toolchain changes. Review them when updating the development tools. No high or critical advisories were reported in the final audit.

1. Copy this project and open a terminal in its root.
2. Run `npm ci`.
3. Copy `.env.example` to `.env` using `Copy-Item .env.example .env`. Keep the existing configured `.env` when using this workspace.
4. Set `DATABASE_URL` and `DIRECT_URL`. For local PostgreSQL both point to the same database. For Neon, use the pooled hostname for `DATABASE_URL` and the direct hostname (without `-pooler`) for `DIRECT_URL`. Keep TLS enabled for Neon; [Neon connection guidance](https://github.com/neondatabase/agent-skills/blob/main/skills/neon-postgres/SKILL.md) explains this distinction.
5. Set `JWT_SECRET` to a random value with at least 32 characters, e.g. `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"`.
6. Set `ADMIN_EMAIL` and choose strong, distinct `ADMIN_PASSWORD`, `DEMO_SELLER_PASSWORD` and `DEMO_BUYER_PASSWORD` values. These placeholders are never accepted by the seed. Passwords need 8 characters and at most 72 UTF-8 bytes.
7. For fictional demonstration accounts set `SEED_DEMO=true`. Set it to `false` for production.
8. Run the following commands in order, stopping if one fails:

```powershell
npm run prisma:generate
npm run db:migrate
npm run db:seed
npm run build
npm start
```

`db:migrate` applies committed migrations without resetting the database. `db:dev` is for developing a **new** migration on a disposable development database; never accept a reset prompt against an important database. The seed is idempotent, does not delete records, and preserves existing passwords and verification decisions. Editing a seed password variable does not reset an existing user's password. Public registration accepts only BUYER and SELLER; create the initial ADMIN through the seed.

### Optional local PostgreSQL with Docker

Set `DB_PASSWORD` in your shell, then run `docker compose up -d db`. Configure both database URLs to use the `trustfirst` user, chosen password, `localhost:5432` and database `trustfirst_lite`. The compose file binds PostgreSQL to loopback and uses a persistent volume. An existing local database on port 5432 needs a different port mapping.

## Configuration

| Variable                                      | Meaning                                                               |
| --------------------------------------------- | --------------------------------------------------------------------- |
| `NODE_ENV`                                    | `development`, `test`, or `production`                                |
| `PORT`                                        | HTTP port, default 3000                                               |
| `DATABASE_URL`                                | Runtime PostgreSQL URL; pooled Neon connection                        |
| `DIRECT_URL`                                  | Prisma migration connection; direct Neon connection                   |
| `JWT_SECRET`                                  | Random signing secret, minimum 32 characters                          |
| `JWT_EXPIRES_IN_SECONDS`                      | 60–86400, default 3600                                                |
| `BCRYPT_ROUNDS`                               | 10–15, default 12                                                     |
| `CORS_ORIGINS`                                | Comma-separated exact HTTP(S) origins; no wildcard                    |
| `AUTH_RATE_LIMIT`                             | Requests per client IP per auth route/window, default 10              |
| `AUTH_RATE_TTL_MS`                            | Authentication rate window in milliseconds, default 60000             |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`               | Initial administrator seed credentials                                |
| `SEED_DEMO`                                   | Seed fictional seller/buyer only when `true`; forbidden in production |
| `DEMO_SELLER_PASSWORD`, `DEMO_BUYER_PASSWORD` | Required for demo seeding                                             |
| `TEST_DATABASE_URL`                           | Separate local test database; name must end in `_test`                |

Required runtime configuration is validated at startup. `.env`, `.local/`, build files, logs and dependencies are ignored by Git. Never copy the private `.env` into source control or public documentation.

## API reference

All routes below are relative to `/api/v1`. Swagger documents examples, query parameters, path IDs, status codes and authorization. Use the [examination walkthrough](docs/SWAGGER_TESTING.md) for exact requests.

| Method | Route                               | Access                                |
| ------ | ----------------------------------- | ------------------------------------- |
| POST   | `/auth/register`                    | Public BUYER/SELLER registration      |
| POST   | `/auth/login`                       | Public                                |
| GET    | `/auth/me`                          | Authenticated                         |
| POST   | `/sellers`                          | SELLER                                |
| GET    | `/sellers`                          | Public search                         |
| GET    | `/sellers/me`                       | SELLER                                |
| GET    | `/sellers/admin/all`                | ADMIN                                 |
| GET    | `/sellers/:id`                      | Public                                |
| PATCH  | `/sellers/:id`                      | Owning SELLER                         |
| DELETE | `/sellers/:id`                      | Owning SELLER, no transaction history |
| PATCH  | `/sellers/:id/verify`               | ADMIN                                 |
| POST   | `/social-accounts`                  | SELLER with profile                   |
| GET    | `/social-accounts/seller/:sellerId` | Public                                |
| PATCH  | `/social-accounts/:id`              | Owning SELLER                         |
| DELETE | `/social-accounts/:id`              | Owning SELLER                         |
| POST   | `/transactions`                     | BUYER; verified seller only           |
| GET    | `/transactions`                     | Participant scope; ADMIN sees all     |
| GET    | `/transactions/:id`                 | Participant or ADMIN                  |
| PATCH  | `/transactions/:id/status`          | Authorized BUYER/SELLER participant   |
| PATCH  | `/transactions/:id/payment`         | Owning BUYER                          |
| DELETE | `/transactions/:id`                 | Owning BUYER; pending, no complaint   |
| POST   | `/complaints`                       | Owning BUYER                          |
| GET    | `/complaints`                       | Participant scope; ADMIN sees all     |
| GET    | `/complaints/:id`                   | Participant or ADMIN                  |
| PATCH  | `/complaints/:id/resolve`           | ADMIN                                 |
| GET    | `/health`                           | Public readiness check                |

Search: `GET /sellers?search=Pius&platform=INSTAGRAM&verificationStatus=VERIFIED&page=1&limit=10`. Search supports business name or normalized username, case-insensitively. Lists use `{ data, meta: { page, limit, total, totalPages } }`; default page is 1, default limit 10, maximum limit 100. Private lists are filtered by the current user's ownership before pagination.

Business fields, contact phone, location, current status, timestamps and declared social accounts are public. Private notes and account emails are excluded from public seller responses. Participants can access relevant purchase/complaint evidence; safe user selections exclude passwords everywhere.

Resource creation returns 201, successful reads/updates 200 and deletions 204. Validation/business errors return 400, missing/expired tokens 401, wrong roles 403, hidden/missing private resources 404, duplicates/concurrent conflicts 409, auth throttling 429 and unexpected failures a generic 500. Health returns 503 with `application: "up", database: "down"` when its database query fails. Error responses consistently contain `statusCode`, `message` and `error`; validation `message` may be an array.

## Business rules

### Verification

Profiles start PENDING. Administrators can mark VERIFIED, REJECTED or SUSPENDED with a private review note. Changed business fields or added/changed/removed social accounts reset VERIFIED/REJECTED profiles to PENDING and clear their previous verification timestamp/note. An unchanged update does not reset review. **Suspension is preserved through seller edits**; only an administrator can reinstate the business. Existing transactions stay accessible. Profiles with transaction history cannot be deleted.

Social usernames are trimmed, lowercased and stripped of leading `@` characters before a unique `(platform, username)` constraint is applied. URLs permit HTTP/HTTPS only, without embedded credentials. The API never fetches or scrapes these URLs.

### Purchase lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: Buyer creates
    PENDING --> CONFIRMED: Seller confirms
    PENDING --> REJECTED: Seller rejects
    PENDING --> CANCELLED: Buyer cancels
    CONFIRMED --> CANCELLED: Buyer cancels before payment
    CONFIRMED --> PAYMENT_RECORDED: Buyer records reference
    PAYMENT_RECORDED --> DISPATCHED: Seller dispatches
    DISPATCHED --> DELIVERED: Buyer confirms receipt
    PAYMENT_RECORDED --> DISPUTED: Eligible complaint
    DISPATCHED --> DISPUTED: Eligible complaint
    DELIVERED --> DISPUTED: Product complaint
    DISPUTED --> PAYMENT_RECORDED: Admin restores saved status
    DISPUTED --> DISPATCHED: Admin restores saved status
    DISPUTED --> DELIVERED: Admin restores status or records justified delivery
```

There is no payment processing. Amounts use `DECIMAL(14,2)` with a positive database CHECK; prefer a JSON decimal string such as `"180000.25"`. Numeric input with at most two decimal places is also accepted. Prisma Decimal handles storage; responses serialize decimals as strings, potentially omitting trailing zeros. Currency defaults to RWF; uppercase three-letter currency codes are accepted without conversion. Delivery dates must be future ISO timestamps with a timezone.

Terms cannot be edited after creation. A buyer can delete only their own PENDING record without a complaint. Sellers cannot record payment or confirm buyer receipt; administrators cannot use participant status actions.

### Complaint policy

One complaint per transaction, submitted by its buyer. Eligible states are PAYMENT_RECORDED, DISPATCHED and DELIVERED. NON_DELIVERY requires the delivery deadline to have passed. For DELIVERED purchases, only WRONG_PRODUCT and DAMAGED_PRODUCT categories are accepted.

Creation atomically saves `previousTransactionStatus` and marks the transaction DISPUTED. The extra saved-status field makes restoration deterministic without adding another main model. No seller is automatically suspended.

Allowed complaint transitions are PENDING → UNDER_REVIEW, RESOLVED or REJECTED, and UNDER_REVIEW → RESOLVED or REJECTED. Repeated review actions and changes to finalized complaints return 409. Every administrator action requires a nonempty response and records `reviewedById`. Final decisions set `resolvedAt` and restore the saved purchase status by default. A RESOLVED decision may instead specify `transactionStatus: "DELIVERED"` when supported by the administrator's recorded explanation. A REJECTED decision must restore the saved status. The client cannot choose arbitrary earlier states.

Serializable Prisma transactions with bounded retries protect cross-record rules. Status updates additionally match the expected current status; requests cannot both successfully act on an obsolete state. See [Prisma's transaction documentation](https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions).

## Database and architecture

The five main models are User, Seller, SocialAccount, Transaction and Complaint. Integer IDs simplify demonstrations. Foreign keys use RESTRICT on deletion to protect evidence. Email, one-profile-per-user, platform/username and complaint/transaction uniqueness are enforced in PostgreSQL. The committed SQL migration also checks positive amounts, currency format, lowercase/trimmed emails and normalized usernames. Indexes support verification filters, private participant lists, complaint status and foreign-key lookups.

See the full [ERD and data dictionary](docs/ERD.md) and standalone [Mermaid ERD](docs/ERD.mmd).

```text
prisma/           schema, committed SQL migration, idempotent seed
src/auth/         JWT strategy/guard, registration/login DTOs
src/users/        safe user selection and account lookup
src/sellers/      profiles, public search and admin review
src/social-accounts/ seller-declared accounts and ownership
src/transactions/ lifecycle, payment references and participant scopes
src/complaints/   private complaints and administrator decisions
src/health/       application/database readiness
src/common/       role/current-user decorators, guard, DTOs, filter, pipes
src/config/       environment validation
test/             real PostgreSQL + Supertest integration tests
scripts/          safe test migration, OpenAPI export and connectivity check
docs/             examination guide, ERD and assessment notes
```

Controllers handle HTTP input; services enforce ownership and business rules through Prisma. Authentication is global by default; only explicitly public endpoints bypass JWT. Roles are read from the database for each valid token so a forged or stale role claim cannot elevate privileges. DTO whitelisting blocks mass assignment. Passwords use bcrypt (default cost 12, 72-byte limit), auth routes have per-IP rate limiting, and Helmet/CORS are configured. SQL uses Prisma's parameterized API; the only raw queries are fixed health/metadata SELECT statements. No stack traces or raw database errors are returned to API clients.

## Automated tests

Use a **separate local** PostgreSQL database with a name ending in `_test`, set `TEST_DATABASE_URL` in `.env`, then run:

```powershell
npm run db:test:migrate
npm run prisma:generate
npm run typecheck
npm run build
npm test
npm run test:e2e
```

The test bootstrap and test-migration helper refuse remote hosts and names without `_test`; they cannot target the Neon database. Tests create fictional users and remove only their own records in dependency order. They exercise actual PostgreSQL constraints, HTTP validation, JWTs, role/ownership checks, a complete purchase, overdue/product complaints, private evidence, final decision protection, seeding, rate limiting and concurrent state updates. Lifecycle unit tests require no database.

On this machine the isolated test cluster lives in ignored `.local/pgdata` on port **55432**. It is independent of the existing PostgreSQL Windows service. If needed, start it with:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D 'E:\api_exam\.local\pgdata' -l 'E:\api_exam\.local\postgres.log' -o '-h 127.0.0.1 -p 55432' start
```

Stop it with the same `pg_ctl.exe -D 'E:\api_exam\.local\pgdata' stop`. On another machine create your own test database instead of copying `.local/`.

`npm run docs:openapi` exports the current Swagger specification to `docs/openapi.json`. [Swagger setup reference](https://docs.nestjs.com/openapi/introduction).

## Deployment and scope

Use the included [Render deployment guide](docs/DEPLOYMENT.md) and `render.yaml` to publish this project from GitHub on Render's Free plan with the existing Neon database. The Blueprint requests private database URLs and generates its own JWT secret. It does not seed or reset data. The intended repository is <https://github.com/juniorpius/trustfirst_exam->.

Build with `npm ci`, `npm run prisma:generate`, and `npm run build`. Configure production environment variables on your Node hosting service, run `npm run db:migrate` as a release step, then run `npm start`. Use HTTPS through the host/reverse proxy. Configure exact CORS origins, keep `SEED_DEMO=false`, create only your private administrator account, and check `/api/v1/health`. The server listens on the hosting service's `PORT`. Swagger remains available for the assessment.

Rate limits are intentionally in memory for this single-instance project. Do not enable broad proxy trust to make forwarded client addresses work; only configure trusted proxy hops for a known deployment if needed. This implementation has no refresh tokens, account/password recovery or uploaded evidence storage. Those features, payments, escrow, automatic fraud detection, external identity/social integrations, frontend, Redis, websockets and microservices are outside the requested scope.

For the presentation use [assessment notes](docs/ASSESSMENT.md) and the [Swagger walkthrough](docs/SWAGGER_TESTING.md).
