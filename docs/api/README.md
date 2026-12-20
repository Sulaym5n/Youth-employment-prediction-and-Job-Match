# REST API

* Base URL: `/api/v1`. Interactive OpenAPI docs: `/api/v1/docs` (JSON: `/api/v1/docs-json`).
* Authentication: `Authorization: Bearer <accessToken>` (15 min). Get it from `POST /auth/login` or
  `POST /auth/refresh`. The refresh token is an `httpOnly` cookie (`ep_refresh`, path `/api/v1/auth`,
  `SameSite=Strict`, `Secure` in production, **so production must be served over HTTPS**).
* Every route not listed as *public* below requires a token, and most also require a role. The role
  is shown by the path prefix: `/job-seekers/me/*` for job seekers, `/employer/*` for employers and
  `/admin/*` for administrators. Ownership is enforced as well: a resource you don't own answers
  **404**, the same as one that doesn't exist, so IDs cannot be probed.
* Lists are paginated with `?page=1&pageSize=20` (max 100) and return `meta.total` / `meta.totalPages`.
* Rate limits: 120 requests/min per IP overall, 10/min on login, registration and password
  endpoints, and 3/min to resend verification e-mails. When exceeded: HTTP 429.

## Envelope

```jsonc
// 2xx
{ "success": true, "data": { /* … */ }, "meta": { "page": 1, "pageSize": 20, "total": 3, "totalPages": 1 } }
// 4xx/5xx
{ "success": false,
  "error": { "statusCode": 400, "code": "BAD_REQUEST", "message": "Validation failed", "details": ["email must be an email"] },
  "path": "/api/v1/auth/job-seeker/register", "timestamp": "2026-12-18T02:00:00.000Z" }
```

| Status | Meaning |
|---|---|
| 400 | Validation failed, unknown fields sent, or business rule violated |
| 401 | Missing or expired token |
| 403 | Wrong role, or action not allowed (e.g. publishing before company approval) |
| 404 | Not found, or not yours |
| 409 | Duplicate (e-mail already registered, already applied) |
| 413 | Upload too large (file *type* violations return 400; type is checked by content, not extension) |
| 503 | ML service or prediction model not available |

## Uploads

| Endpoint | Field(s) | Allowed |
|---|---|---|
| `POST /job-seekers/me/cvs` | `file` | PDF, DOC, DOCX ≤ 5 MB (max 5 CVs) |
| `POST /jobs/{id}/applications` | `cv`, `coverLetter` (files), `cvId`, `coverLetterText` | PDF, DOC, DOCX ≤ 5 MB each |
| `POST /employer/company/logo` | `file` | PNG, JPEG, WebP ≤ 2 MB |

## Endpoints

Generated from the running API's OpenAPI document.

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | public |  |

### Notifications

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/notifications` | bearer |  |
| GET | `/api/v1/notifications/unread-count` | bearer |  |
| PATCH | `/api/v1/notifications/{id}/read` | bearer |  |
| POST | `/api/v1/notifications/read-all` | bearer |  |

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/auth/job-seeker/register` | public | Register a job seeker account |
| POST | `/api/v1/auth/employer/register` | public | Register an employer account and company (pending admin approval) |
| POST | `/api/v1/auth/login` | public |  |
| POST | `/api/v1/auth/refresh` | public | Rotate the refresh-token cookie and obtain a new access token |
| POST | `/api/v1/auth/logout` | public |  |
| GET | `/api/v1/auth/me` | bearer |  |
| POST | `/api/v1/auth/forgot-password` | public |  |
| POST | `/api/v1/auth/reset-password` | public |  |
| POST | `/api/v1/auth/change-password` | bearer |  |
| POST | `/api/v1/auth/verify-email` | public |  |
| POST | `/api/v1/auth/resend-verification` | bearer |  |

### Account

| Method | Path | Auth | Description |
|---|---|---|---|
| PATCH | `/api/v1/users/me` | bearer |  |
| POST | `/api/v1/users/me/deactivate` | bearer |  |

### Job seekers

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/job-seekers/me` | bearer |  |
| PUT | `/api/v1/job-seekers/me` | bearer |  |
| PUT | `/api/v1/job-seekers/me/notification-preferences` | bearer |  |
| GET | `/api/v1/job-seekers/me/cvs` | bearer |  |
| POST | `/api/v1/job-seekers/me/cvs` | bearer |  |
| PUT | `/api/v1/job-seekers/me/cvs/{id}/default` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/cvs/{id}` | bearer |  |
| GET | `/api/v1/job-seekers/me/cvs/{id}/download` | bearer |  |
| GET | `/api/v1/job-seekers/me/saved-jobs` | bearer |  |
| PUT | `/api/v1/job-seekers/me/saved-jobs/{vacancyId}` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/saved-jobs/{vacancyId}` | bearer |  |

### Skills

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/skills` | public |  |
| GET | `/api/v1/job-seekers/me/skills` | bearer |  |
| POST | `/api/v1/job-seekers/me/skills` | bearer |  |
| PATCH | `/api/v1/job-seekers/me/skills/{id}` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/skills/{id}` | bearer |  |

### Education & training

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/job-seekers/me/educations` | bearer |  |
| POST | `/api/v1/job-seekers/me/educations` | bearer |  |
| PATCH | `/api/v1/job-seekers/me/educations/{id}` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/educations/{id}` | bearer |  |
| GET | `/api/v1/job-seekers/me/certifications` | bearer |  |
| POST | `/api/v1/job-seekers/me/certifications` | bearer |  |
| PATCH | `/api/v1/job-seekers/me/certifications/{id}` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/certifications/{id}` | bearer |  |

### Work experience

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/job-seekers/me/experiences` | bearer |  |
| POST | `/api/v1/job-seekers/me/experiences` | bearer |  |
| PATCH | `/api/v1/job-seekers/me/experiences/{id}` | bearer |  |
| DELETE | `/api/v1/job-seekers/me/experiences/{id}` | bearer |  |

### Companies

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/employer/company` | bearer |  |
| PUT | `/api/v1/employer/company` | bearer |  |
| POST | `/api/v1/employer/company/logo` | bearer |  |
| DELETE | `/api/v1/employer/company/logo` | bearer |  |
| GET | `/api/v1/companies/{id}` | public |  |
| GET | `/api/v1/companies/{id}/logo` | public |  |

### Employer

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/employer/dashboard` | bearer |  |

### Jobs (public)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/jobs` | public | Search and filter published vacancies |
| GET | `/api/v1/jobs/{id}` | public |  |
| GET | `/api/v1/job-categories` | public |  |

### Employer vacancies

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/employer/jobs` | bearer |  |
| POST | `/api/v1/employer/jobs` | bearer | Create a vacancy (saved as a draft) |
| GET | `/api/v1/employer/jobs/{id}` | bearer |  |
| PUT | `/api/v1/employer/jobs/{id}` | bearer |  |
| DELETE | `/api/v1/employer/jobs/{id}` | bearer |  |
| POST | `/api/v1/employer/jobs/{id}/publish` | bearer |  |
| POST | `/api/v1/employer/jobs/{id}/close` | bearer |  |

### Applications (job seeker)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/jobs/{id}/applications` | bearer |  |
| GET | `/api/v1/job-seekers/me/applications` | bearer |  |
| GET | `/api/v1/job-seekers/me/applications/{id}` | bearer |  |
| POST | `/api/v1/job-seekers/me/applications/{id}/withdraw` | bearer |  |
| GET | `/api/v1/job-seekers/me/applications/{id}/documents/{documentId}/download` | bearer |  |

### Applications (employer)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/employer/applications` | bearer |  |
| GET | `/api/v1/employer/applications/{id}` | bearer |  |
| PATCH | `/api/v1/employer/applications/{id}/status` | bearer |  |
| PATCH | `/api/v1/employer/applications/{id}/notes` | bearer |  |
| POST | `/api/v1/employer/applications/{id}/interviews` | bearer |  |
| PATCH | `/api/v1/employer/interviews/{id}` | bearer |  |
| GET | `/api/v1/employer/applications/{id}/documents/{documentId}/download` | bearer |  |

### Matching

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/job-seekers/me/matches` | bearer | Recommended jobs ranked by profile-to-vacancy similarity |
| GET | `/api/v1/job-seekers/me/matches/{vacancyId}` | bearer |  |

### Employment prediction

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/predictions` | bearer | Estimate employment status from profile demographics (2018 LFS model) |
| GET | `/api/v1/predictions/history` | bearer |  |
| GET | `/api/v1/predictions/status` | bearer |  |

### Admin

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/v1/admin/dashboard` | bearer |  |
| GET | `/api/v1/admin/users` | bearer |  |
| GET | `/api/v1/admin/users/{id}` | bearer |  |
| PATCH | `/api/v1/admin/users/{id}/status` | bearer |  |
| POST | `/api/v1/admin/admins` | bearer |  |
| GET | `/api/v1/admin/companies` | bearer |  |
| GET | `/api/v1/admin/companies/{id}` | bearer |  |
| PATCH | `/api/v1/admin/companies/{id}/status` | bearer |  |
| GET | `/api/v1/admin/vacancies` | bearer |  |
| PATCH | `/api/v1/admin/vacancies/{id}/moderate` | bearer |  |
| GET | `/api/v1/admin/categories` | bearer |  |
| POST | `/api/v1/admin/categories` | bearer |  |
| PATCH | `/api/v1/admin/categories/{id}` | bearer |  |
| GET | `/api/v1/admin/applications` | bearer |  |
| GET | `/api/v1/admin/notifications/deliveries` | bearer |  |
| POST | `/api/v1/admin/notifications/deliveries/{id}/retry` | bearer |  |
| GET | `/api/v1/admin/audit-logs` | bearer |  |
| GET | `/api/v1/admin/reports` | bearer |  |
