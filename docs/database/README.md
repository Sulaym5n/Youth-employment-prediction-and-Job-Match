# Database

PostgreSQL 17, managed with Prisma (`apps/backend/prisma/schema.prisma`). Migrations live in
`apps/backend/prisma/migrations` and are applied with `prisma migrate deploy` when the container starts.

```mermaid
erDiagram
  User ||--o| JobSeekerProfile : has
  User ||--o| Company : owns
  User ||--o{ RefreshToken : ""
  User ||--o{ UserToken : "verify/reset"
  User ||--o{ Notification : receives
  User ||--o{ AuditLog : performs
  User ||--o{ StoredFile : uploads
  JobSeekerProfile ||--o{ Education : ""
  JobSeekerProfile ||--o{ WorkExperience : ""
  JobSeekerProfile ||--o{ Certification : ""
  JobSeekerProfile ||--o{ UserSkill : ""
  JobSeekerProfile ||--o{ JobSeekerPreferredCategory : ""
  JobSeekerProfile ||--o{ SavedVacancy : ""
  JobSeekerProfile ||--o{ Application : submits
  JobSeekerProfile ||--o{ MatchResult : ""
  JobSeekerProfile ||--o{ PredictionHistory : ""
  Skill ||--o{ UserSkill : ""
  Skill ||--o{ VacancySkill : ""
  Company ||--o{ Vacancy : posts
  JobCategory ||--o{ Vacancy : classifies
  Vacancy ||--o{ VacancySkill : requires
  Vacancy ||--o{ Application : receives
  Vacancy ||--o{ MatchResult : ""
  Application ||--o{ ApplicationDocument : ""
  Application ||--o{ ApplicationStatusHistory : ""
  Application ||--o{ Interview : ""
  StoredFile ||--o{ ApplicationDocument : ""
  Notification ||--o{ NotificationDelivery : "per channel"
```

## Notable constraints

| Constraint | Purpose |
|---|---|
| `Application @@unique([vacancyId, profileId])` | One application per job seeker per vacancy, enforced in the database |
| `Company.ownerId @unique` | One company per employer account |
| `Notification @@unique([userId, dedupeKey])` | Idempotent notifications (safe job retries) |
| `NotificationDelivery @@unique([notificationId, channel])` | One delivery record per channel |
| `MatchResult @@unique([profileId, vacancyId])` | Cached match, recomputed when stale |
| `RefreshToken.tokenHash @unique`, `UserToken.tokenHash @unique` | Only hashes are stored |

## Domain enums

* **Region**: the eight GBoS local government areas: Banjul, Kanifing, Brikama, Mansakonko, Kerewan,
  Kuntaur, Janjanbureh and Basse. Survey data and the prediction model use the same areas.
* **EducationLevel**: `NONE`, `NON_FORMAL`, `MADRASSA`, `PRIMARY`, `LOWER_SECONDARY`,
  `UPPER_SECONDARY`, `VOCATIONAL`, `DIPLOMA`, `HIGHER_DIPLOMA`, `BACHELORS`, `MASTERS`, `DOCTORATE`.
  "No formal education" is a valid, complete answer.
* **ApplicationStatus**: `SUBMITTED → UNDER_REVIEW → SHORTLISTED → INTERVIEW_SCHEDULED → ACCEPTED | REJECTED`,
  plus `WITHDRAWN`, which only the applicant can set. The allowed employer transitions are in
  `apps/backend/src/modules/applications/application-status.ts`. Every change is recorded in
  `ApplicationStatusHistory`.
* **VacancyStatus**: `DRAFT`, `PUBLISHED`, `CLOSED`, or `REMOVED` (removed by a moderator).

## Seed data

`npm run prisma:seed` (development) or `node dist-scripts/prisma/seed.js` (container) loads only
**reference data**: job categories and common skills, including Gambian languages. It never loads
fake users, companies or vacancies. Set `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` to
create the first administrator.
