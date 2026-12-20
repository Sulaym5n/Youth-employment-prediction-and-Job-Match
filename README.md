# Gambia Jobs: AI-powered employment platform

A job-matching platform for The Gambia. **Job seekers** build a profile (formal education is optional,
and vocational skills, trades and informal work count), get matched to vacancies, apply with a CV and
track their applications. **Employers** register a company, are approved by an administrator, then post
vacancies and manage applicants. **Administrators** approve employers, moderate content, monitor
notifications and read labour-market reports.

```
employment-platform/
├── apps/
│   ├── frontend/   React 19 + TypeScript + Vite + Tailwind (public site + 3 portals)
│   ├── backend/    NestJS 11 + Prisma 6 + PostgreSQL + BullMQ (REST API /api/v1)
│   └── ml/         FastAPI + scikit-learn (matching engine, employment-status model)
├── infrastructure/
│   ├── docker/     Dockerfiles + backend entrypoint (runs migrations)
│   └── nginx/      SPA hosting + /api reverse proxy
├── docs/           architecture, database, API
└── docker-compose.yml
```

Further reading: [architecture and design decisions](docs/architecture/README.md) ·
[database](docs/database/README.md) · [API](docs/api/README.md) · [ML service and model](apps/ml/README.md)

## Prerequisites

* Node.js 20 or later (developed on Node 24; see `.nvmrc`)
* Python 3.11 or later for the ML service
* Docker with Docker Compose v2

> **Package manager.** The workspace is defined for both npm (`workspaces` in `package.json`) and
> pnpm (`pnpm-workspace.yaml`). The committed lockfile is **`package-lock.json`**, and the Dockerfiles
> and the commands below use npm. pnpm could not be installed in the development environment (no
> network access to its distribution), so no `pnpm-lock.yaml` is provided. If you prefer pnpm, run
> `pnpm install` and use `pnpm --filter <app> <script>`.

## Quick start (development)

```bash
# 1. configuration
cp .env.example .env                                   # change every secret
cp apps/backend/.env.example apps/backend/.env         # DATABASE_URL, REDIS_URL, JWT secrets, ML key
cp apps/ml/.env.example apps/ml/.env                   # ML_API_KEY = backend ML_SERVICE_API_KEY
cp apps/frontend/.env.example apps/frontend/.env

# 2. infrastructure: PostgreSQL :5434, Redis :6381, mail catcher UI :1081 / SMTP :1026
npm run infra:up

# 3. dependencies
npm install
python -m venv apps/ml/.venv && apps/ml/.venv/bin/pip install -r apps/ml/requirements-dev.txt

# 4. database
npm run db:deploy        # apply migrations (use db:migrate while changing the schema)
npm run db:seed          # reference data only: job categories and skills
npm run admin:create -- --email admin@example.gm --first Ada --last Admin   # prompts for a password

# 5. run (three terminals)
npm run dev:ml           # http://localhost:8001/docs
npm run dev:backend      # http://localhost:4000/api/v1/docs (Swagger)
npm run dev:frontend     # http://localhost:5180
```

E-mails (verification, password reset, notifications) arrive in the mail catcher at
<http://localhost:1081>.

### Ports

Non-default host ports avoid clashes with other local services. Change them in `.env`.

| Service | Host port |
|---|---|
| Frontend (Vite dev) | 5180 |
| Backend API | 4000 |
| ML service | 8001 |
| PostgreSQL | 5434 |
| Redis | 6381 |
| Mail catcher UI / SMTP | 1081 / 1026 |
| Nginx (full Docker stack) | 8088 |

## Full stack with Docker

```bash
cp .env.example .env     # set POSTGRES_PASSWORD, JWT_*, ML_SERVICE_API_KEY (and optionally BOOTSTRAP_ADMIN_*)
docker compose up -d --build
# open http://localhost:8088
```

When the backend container starts, it runs `prisma migrate deploy` and the idempotent reference
seed. To create an administrator inside the container:

```bash
docker compose exec backend node dist-scripts/scripts/create-admin.js --email admin@example.gm --first Ada --last Admin
```

## Tests

```bash
npm test                 # backend unit tests (Jest) + ML tests (pytest)
npm run typecheck        # backend + frontend TypeScript

# backend end-to-end tests against real PostgreSQL + Redis (+ ML service if running).
# They refuse to run unless the database name ends in _test.
createdb ... employment_platform_test   # or: docker compose exec postgres createdb -U employment employment_platform_test
DATABASE_URL=postgresql://…/employment_platform_test npx -w backend prisma migrate deploy
DATABASE_URL=postgresql://…/employment_platform_test npm run test:e2e
```

## Roles and access

| Role | How the account is created |
|---|---|
| Job seeker | Public registration |
| Employer | Public registration. The company starts as **PENDING** and can only publish after an admin approves it. |
| Administrator | **Never** through public registration. An existing admin creates it (Admin → Users), or it is created with `npm run admin:create`, or once with `BOOTSTRAP_ADMIN_*` when seeding. |

Company states: `PENDING → APPROVED | REJECTED`, and `APPROVED ↔ SUSPENDED`. Suspending a company
hides its vacancies at once.
Application states: `SUBMITTED → UNDER_REVIEW → SHORTLISTED → INTERVIEW_SCHEDULED → ACCEPTED | REJECTED`,
plus `WITHDRAWN`, which only the applicant can set.

## Security summary

* bcrypt password hashing. Short-lived JWT access tokens held in memory. Rotating refresh tokens in
  an `httpOnly` cookie, stored hashed, with reuse detection.
* Global JWT guard (public routes opt out explicitly) and role guard. Ownership checks in every
  service, which scopes queries to the caller's profile or company.
* Strict DTO validation (`whitelist` + `forbidNonWhitelisted`). Rate limiting, with stricter limits
  on authentication endpoints. Helmet and CORS allow-list.
* Uploads are checked by magic bytes (PDF/DOC/DOCX ≤ 5 MB; PNG/JPEG/WebP logos ≤ 2 MB) and stored
  under random names outside any public directory. They are downloaded only through authorized
  endpoints, and every download is audit-logged.
* Responses contain no password hashes, token hashes or file paths. Errors use one consistent format.
* An audit log records logins, administrative actions, status changes and document downloads.
* All secrets come from environment variables. The API refuses to start with placeholder or short JWT secrets.

## Matching and prediction

* **Matching** returns a 0–100 *similarity* score with matched and missing skills and an
  explanation. It is not a hiring probability. Applicants are never rejected or hidden because of
  their score, and employers sort by match only if they choose to.
* **Employment-status prediction** is trained on the 2018 Gambia Labour Force Survey and uses age,
  sex, LGA and education only. It is presented as a population-level estimate from 2018 data. See
  [apps/ml/README.md](apps/ml/README.md) for the methodology and its limitations.

## Known limitations

* **No trained prediction model is included.** The 2018 LFS dataset (`LFS_Final.dta`) is not part
  of the repository. Follow [apps/ml/datasets/README.md](apps/ml/datasets/README.md) to map its
  variables and train. Until then, the prediction endpoint returns *503: model not available* and
  the UI says so.
* **Docker images have not been built yet.** The development machine had no Node, Python or Nginx
  base images and only a very slow network, so `docker compose up --build` is untested.
  `docker compose config` validates. Everything else was verified with the services running
  directly on the host (see below).
* There are no frontend unit tests yet. The frontend is verified by a strict type check, the
  production build, and end-to-end API tests that use the same contracts.

## Verification status (2026-12-18)

| Check | Result |
|---|---|
| Backend type check (`tsc --noEmit`) and build | pass |
| Frontend type check (`tsc -b`) and production build | pass |
| Backend unit tests (Jest) | 16 passed |
| Backend end-to-end tests against real PostgreSQL + Redis + SMTP + ML service | 14 passed |
| ML service tests (pytest: matching, API, training pipeline on synthetic data) | 17 passed |
| Manual API smoke test through the Vite proxy: registration, admin approval, publish, ML matching (score, matched and missing skills, explanation), job alerts, e-mail delivery, prediction returns 503 when no model is trained | pass |
| Refresh-token rotation and reuse detection (cookie `HttpOnly`, `SameSite=Strict`) | pass |
| Docker image builds | **not run** (see Known limitations) |
| Prediction model training | **not run**: the dataset is not available |
