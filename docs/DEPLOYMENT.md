# GitHub and Render deployment

The assessment's Task 7 requires a deployed backend, configured database, accessible API base URL and evidence that the live endpoints work. Task 8 asks you to demonstrate the deployed APIs.

This project includes `render.yaml` for a **Free Node web service** using the existing Neon PostgreSQL database. It does not create another database or a paid Render service.

## 1. Push the project to GitHub

Target repository: <https://github.com/juniorpius/trustfirst_exam->. Sign in to a GitHub account with write access to that repository. If the repository does not exist, its owner must create it first. Choose an empty repository; do not overwrite existing remote history.

Run from the project root:

```powershell
git status
git remote -v
git branch --show-current
```

The source, schema, migrations, lockfile, tests and documentation belong in Git. `.env`, `.local/`, `node_modules/`, `dist/` and generated Prisma output are ignored. Keep all connection strings, passwords, tokens and private test data out of commits.

After reviewing the changes, the first push uses branch `main` and remote `origin` pointing to the target repository. The account used by `gh auth status` or your Git credential manager must have access to that exact repository. A 404 can mean a missing repository or insufficient access.

## 2. Create a Render Blueprint

1. Sign in at <https://dashboard.render.com>.
2. Connect the GitHub account that can access the repository.
3. Choose **New → Blueprint**.
4. Select the repository and branch **main**.
5. Render reads the committed `render.yaml`.
6. Review the service **trustfirst-lite**, runtime **Node**, plan **Free**, region **Ohio**.
7. Provide the two requested secret values from your private configuration:
   - `DATABASE_URL`: Neon pooled URL used by application requests.
   - `DIRECT_URL`: Neon direct URL used for migrations.
8. Apply/create the Blueprint and follow the deployment logs.

Render generates a separate random `JWT_SECRET`. Passwords and database credentials are never written into `render.yaml`. The existing Neon administrator account remains available because deployment uses the same database. Administrator passwords are not needed in the Render runtime environment.

Ohio is selected because the supplied Neon connection is in AWS `us-east-2`; placing the API near its database reduces database network round trips. See [Render regions](https://render.com/docs/regions).

## 3. Build and start settings

| Setting           | Value                           |
| ----------------- | ------------------------------- |
| Runtime           | Node                            |
| Node version      | `24.24.0`, from `.node-version` |
| Branch            | `main`                          |
| Root directory    | Repository root; leave empty    |
| Build command     | `npm run render:build`          |
| Start command     | `npm run render:start`          |
| Health check path | `/api/v1/health`                |
| Plan              | Free                            |
| Region            | Ohio                            |

The build command installs development tools needed for compilation, generates Prisma Client, builds NestJS and applies committed migrations. It stops if any step fails. It does not reset data or run the demo seed. Free Render services do not support pre-deploy commands, so migration deployment runs at the end of the build. A paid service can use a separate migration pre-deploy command later. [Render Blueprint reference](https://render.com/docs/blueprint-spec).

The start command runs the compiled API. The server binds to `0.0.0.0` and uses Render's `PORT`; do not hardcode port 3000 in Render. Without an explicit `CORS_ORIGINS` override, the API permits the deployed origin supplied by Render as `RENDER_EXTERNAL_URL`. [Render environment variables](https://render.com/docs/environment-variables).

## 4. Manual Web Service alternative

If you choose **New → Web Service** instead of a Blueprint, select the same Git repository, branch, plan and commands above. Add these environment variables before deploying:

| Variable                 | Value/source                                         |
| ------------------------ | ---------------------------------------------------- |
| `NODE_ENV`               | `production`                                         |
| `DATABASE_URL`           | Private Neon pooled URL                              |
| `DIRECT_URL`             | Private Neon direct URL                              |
| `JWT_SECRET`             | Generate a fresh random value, minimum 32 characters |
| `JWT_EXPIRES_IN_SECONDS` | `3600`                                               |
| `BCRYPT_ROUNDS`          | `12`                                                 |
| `AUTH_RATE_LIMIT`        | `10`                                                 |
| `AUTH_RATE_TTL_MS`       | `60000`                                              |
| `SEED_DEMO`              | `false`                                              |

Do not copy your entire local `.env` into Render. The local test database URL, demo passwords and seed administrator credentials are not needed to run the deployed API.

## 5. Verify the live deployment

Render assigns a URL such as `https://YOUR-SERVICE.onrender.com`. Copy the actual URL shown in its dashboard; that example is not a claimed live deployment.

| Purpose                       | URL                                               |
| ----------------------------- | ------------------------------------------------- |
| API base URL to submit        | `https://YOUR-SERVICE.onrender.com/api/v1`        |
| Swagger examination interface | `https://YOUR-SERVICE.onrender.com/api/docs`      |
| OpenAPI JSON                  | `https://YOUR-SERVICE.onrender.com/api/docs-json` |
| Application/database health   | `https://YOUR-SERVICE.onrender.com/api/v1/health` |

1. Open the live health endpoint. Expect HTTP 200 with `application: "up"` and `database: "up"`.
2. Open the live Swagger page. Check that page/limit inputs are ordinary integer fields.
3. Log in using your existing administrator's configured email and password.
4. Authorize Swagger with the returned JWT.
5. Execute `GET /api/v1/auth/me`; confirm role ADMIN.
6. Execute `GET /api/v1/sellers/admin/all?page=1&limit=10`; expect HTTP 200.
7. Execute public `GET /api/v1/sellers` to show recorded seller verification statuses.
8. Perform the buyer/seller purchase and complaint scenarios in `SWAGGER_TESTING.md`, using the **live** Swagger page.
9. Save the live API base URL and Swagger URL for submission. Capture screenshots of live health and successful API responses without exposing JWTs, passwords or private configuration.

Tokens obtained locally use the local signing secret. Log in again on the live API before authorizing the live Swagger page.

## Free-plan startup delay

Render's Free web service sleeps after 15 minutes of inactivity and may take about a minute to restart on the next visit. Open the deployed health endpoint and Swagger before the presentation so the service is ready. Keep using the application normally during the demonstration. [Render Free service limits](https://render.com/docs/free).

The Neon database persists independently of the web service's temporary filesystem. The app does not rely on local SQLite, uploaded files or Redis.

## Troubleshooting

- **Repository not found:** verify the exact owner/name and authenticate with an account that has repository access.
- **Nest/TypeScript/Prisma command missing:** use `npm run render:build`; it explicitly installs the development dependencies required to compile.
- **Missing `DIRECT_URL`:** set the direct Neon URL in Render before building. Prisma configuration reads this variable.
- **Database connection failure:** check both private Neon URLs and keep TLS enabled. Runtime uses the pooled URL; migrations use the direct URL.
- **Startup fails with JWT configuration error:** provide a random `JWT_SECRET` with at least 32 characters, or let the Blueprint generate it.
- **HTTP 401:** log in on the live API and replace the saved token.
- **HTTP 403:** use the token for the required role.
- **HTTP 404 at `/`:** open `/api/docs` or an implemented API endpoint; this backend has no frontend landing page.
