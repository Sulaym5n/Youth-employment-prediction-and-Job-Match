# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser<br/>React SPA] -->|HTTPS| N[Nginx<br/>static files + /api proxy]
  N -->|/api/v1| API[NestJS API<br/>modular monolith]
  API --> PG[(PostgreSQL)]
  API --> R[(Redis)]
  R --> W[BullMQ workers<br/>in the API process]
  W --> SMTP[SMTP server]
  API -->|X-API-Key| ML[FastAPI ML service]
  ML --> ART[(joblib model artefacts)]
  API --> FS[(Private file storage)]
```

| Component | Technology | Responsibility |
|---|---|---|
| `apps/frontend` | React 19, TypeScript, Vite, Tailwind v4, React Router 7, TanStack Query 5, React Hook Form + Zod, Axios, Lucide | Public site and the three portals (job seeker, employer, admin) |
| `apps/backend` | NestJS 11, TypeScript, Prisma 6, PostgreSQL, Passport-JWT, BullMQ, Nodemailer, Swagger | REST API `/api/v1`, auth, business rules, notifications, audit |
| `apps/ml` | Python, FastAPI, pandas, NumPy, scikit-learn, joblib | Employment-status prediction and job matching |
| `infrastructure` | Docker, Docker Compose, Nginx | Containers and reverse proxy |

## Key decisions

### Modular monolith for the API
One NestJS process with one module per bounded context (`auth`, `users`, `job-seekers`, `skills`,
`education`, `experience`, `companies`, `employers`, `vacancies`, `applications`, `matching`,
`predictions`, `notifications`, `admin`, `audit`). Modules talk through injected services, never
through each other's tables. This keeps deployment simple for a national-scale but modest workload
and leaves clear seams if a module ever has to be extracted.

### Python only where Python earns its place
The ML service is a separate FastAPI process because scikit-learn and pandas live in Python. It is
stateless: the API sends it plain feature payloads and stores the results (`MatchResult`,
`PredictionHistory`). The ML service never touches the database. It is reachable only from the API and
requires an `X-API-Key` header.

### Authentication
* Passwords: bcrypt (cost 12). Login takes the same time whether or not the e-mail exists.
* Access token: JWT (HS256, 15 minutes), kept **in memory** in the SPA, never in `localStorage`.
* Refresh token: random 256-bit value in an `httpOnly`, `SameSite=Strict` cookie scoped to
  `/api/v1/auth`. Only its SHA-256 hash is stored. Tokens rotate on every refresh. Reusing an old
  token revokes the whole token family (theft detection).
* Every request re-checks that the account is still `ACTIVE`, so suspensions take effect immediately.
* Guards run globally in this order: rate limiter, JWT (opt-out with `@Public()`), roles (`@Roles()`).
  Ownership is checked in the services, by scoping every query to the caller's profile or company.

### Roles and administrators
`JOB_SEEKER`, `EMPLOYER`, `ADMIN`. The public registration endpoints can only create job seekers or
employers. Administrators are created by another administrator (`POST /admin/admins`), with the
`npm run admin:create` CLI, or once at bootstrap from environment variables.

### Employer approval
Employer registration creates a `Company` in `PENDING`. Only `APPROVED` companies can publish, and
only their vacancies are publicly visible. If an administrator suspends a company, its vacancies drop
out of public search without data being deleted. When a rejected company edits its profile, it goes
back to `PENDING` for review.

### Files
Uploads go into a private directory outside the web root. The real type is detected from magic
bytes; the extension and the client's MIME type are ignored. Allowed types are PDF, DOC and DOCX up to
5 MB, and PNG, JPEG and WebP logos up to 2 MB. Files are stored under random names. CVs and application
documents are streamed only through authorized endpoints: the owner, or the employer of the vacancy
the document was submitted to. Downloads are audit-logged. Only company logos are public.

### Notifications
`NotificationsService.notify()` writes an in-app notification and queues e-mail delivery as a
BullMQ job. A `(userId, dedupeKey)` unique constraint makes notifications idempotent, so a retried job
cannot notify twice. Each channel has a `NotificationDelivery` row with status, attempts and the last
error, and administrators can retry failed e-mails. When a vacancy is published, it fans out to
matching job seekers in a background job. An hourly repeatable job closes expired vacancies.

### Matching
The API builds a profile payload and a vacancy payload and sends both to the ML service. The service
returns a 0–100 **similarity** score, matched and missing skills, a per-component breakdown and a
plain-language explanation. Results are cached in `MatchResult` and recomputed when the profile or
vacancy changes. A snapshot of the score is kept on each application. The score is shown to employers
as decision support only: nothing is ever rejected automatically, and sorting by match is optional.

### Prediction
See [`apps/ml/README.md`](../../apps/ml/README.md). It uses only demographic inputs that exist in the
2018 Labour Force Survey (age, sex, local government area and education). It never uses anything that
describes current work, because that would leak the label. The UI presents the output as a
population-level estimate from 2018 data, not as a statement about the individual.

## Response format

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { "page": 1, "pageSize": 20, "total": 57, "totalPages": 3 } }
// error
{ "success": false, "error": { "statusCode": 409, "code": "CONFLICT", "message": "You have already applied to this vacancy" },
  "path": "/api/v1/jobs/…/apply", "timestamp": "…" }
```

Validation uses a global `ValidationPipe` with `whitelist` and `forbidNonWhitelisted`, so unknown
fields are rejected and fields such as `role` or `status` cannot be mass-assigned. Responses are built
from explicit `select`s and presenters, never from raw Prisma rows. Password hashes, token hashes and
storage paths never leave the API.
