# TrustFirst Lite — examination notes

**Rwanda Polytechnic – Kigali College**  
Module: API Development · Code: ITLAD701 · Final Practical Project · Maximum marks: 50.

## Problem and objectives

Social media buyers may find it difficult to distinguish a reviewed business from an unreviewed seller, preserve purchase agreements or organize complaints. TrustFirst Lite provides business registration, manual verification, public search, transaction records and private complaint review through a REST API. Its slogan is **Verify Before You Pay**. It records evidence and administrative decisions without claiming that review guarantees honesty or that a complaint proves fraud.

## Suggested 10-minute demonstration

| Time     | Demonstration                                                  | Evidence                                       |
| -------- | -------------------------------------------------------------- | ---------------------------------------------- |
| 0–1 min  | Explain the local commerce problem and the three roles         | Project objectives and Swagger tags            |
| 1–2 min  | Explain the five related models                                | `docs/ERD.md` or standalone `docs/ERD.mmd`     |
| 2–3 min  | Register/login and use Authorize                               | JWT access token; `/auth/me` excludes password |
| 3–4 min  | Create seller + social account; admin verifies                 | PENDING → VERIFIED; private review notes       |
| 4–6 min  | Buyer creates purchase; seller confirms; buyer records payment | Role-controlled state transitions              |
| 6–7 min  | Seller dispatches and buyer confirms delivery                  | DELIVERED, exact decimal amount                |
| 7–8 min  | Submit DAMAGED_PRODUCT complaint; admin reviews/resolves       | DISPUTED; reviewer, response and resolvedAt    |
| 8–9 min  | Attempt self-verification and another buyer's private record   | 403 and 404; no data leak                      |
| 9–10 min | Show health, test results, migration and Git status            | PostgreSQL connectivity and working backend    |

Follow `docs/SWAGGER_TESTING.md` for exact endpoint bodies. Keep buyer, seller and administrator tokens labeled in private notes and replace Swagger authorization before each role's action. Do not display `.env`, connection credentials or password hashes on a projector.

## Explain these design choices

- **NestJS modules:** HTTP handling in controllers, business rules in services, reusable DTO validation and guards.
- **Authentication vs authorization:** a signed token identifies the account; the current database role and ownership determine each permitted action.
- **Relational integrity:** unique keys and restrictive foreign keys protect seller identity, complaint uniqueness and transaction history.
- **Money:** PostgreSQL DECIMAL(14,2), positive CHECK and Prisma Decimal; no monetary floating-point calculations.
- **Atomic changes:** complaint creation and transaction disputes succeed together; serializable transactions and conditional updates protect concurrent actions.
- **Saved dispute state:** `previousTransactionStatus` restores the exact prior state without another main model or complex audit subsystem.
- **Manual verification:** business edits require re-review, while suspended sellers cannot reinstate themselves by editing a profile.
- **Privacy:** public seller responses use an explicit field selection; private transactions/complaints are scoped to participants and administrators.
- **Limits of evidence:** social handles and payment references are declarations. No external account, payment or identity integration is claimed.
- **Assessment interface:** Swagger has bearer authorization, enum dropdowns, meaningful examples, errors and all 26 implemented operations.

## Deliverables

| Requirement                                 | Location                                              |
| ------------------------------------------- | ----------------------------------------------------- |
| Backend source and six Swagger tags         | `src/`                                                |
| Five database models and enums              | `prisma/schema.prisma`                                |
| Applied SQL migration and CHECK constraints | `prisma/migrations/20261217000100_init/migration.sql` |
| Environment-based idempotent seed           | `prisma/seed.ts`                                      |
| Complete ERD                                | `docs/ERD.md`, `docs/ERD.mmd`                         |
| Swagger examination walkthrough             | `docs/SWAGGER_TESTING.md`                             |
| Standalone OpenAPI specification            | `docs/openapi.json`                                   |
| Jest business policy tests                  | `src/**/*.spec.ts`                                    |
| Supertest + real PostgreSQL tests           | `test/api.e2e-spec.ts`                                |
| Installation, configuration, deployment     | `README.md`, `.env.example`, `compose.yaml`           |

## Scope and possible future work

The API intentionally excludes a frontend, payment processing, escrow, real national ID documents, biometric verification, social OAuth/scraping, AI prediction, real-time sockets and subscription billing. A later project could add password recovery, refresh tokens or managed evidence files after defining their security and operational requirements. They are not required to run this assessment project.
