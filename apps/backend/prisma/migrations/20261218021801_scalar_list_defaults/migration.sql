-- AlterTable
ALTER TABLE "JobSeekerProfile" ALTER COLUMN "preferredRegions" SET DEFAULT ARRAY[]::"Region"[],
ALTER COLUMN "preferredEmploymentTypes" SET DEFAULT ARRAY[]::"EmploymentType"[];

-- AlterTable
ALTER TABLE "MatchResult" ALTER COLUMN "matchedSkills" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "missingSkills" SET DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Vacancy" ALTER COLUMN "mandatoryRequirements" SET DEFAULT ARRAY[]::TEXT[];

-- Backfill: Prisma treats NULL lists as [], but SQL filters such as
-- "preferredRegions = '{}'" (Prisma isEmpty) do not match NULL.
UPDATE "JobSeekerProfile" SET "preferredRegions" = ARRAY[]::"Region"[] WHERE "preferredRegions" IS NULL;
UPDATE "JobSeekerProfile" SET "preferredEmploymentTypes" = ARRAY[]::"EmploymentType"[] WHERE "preferredEmploymentTypes" IS NULL;
UPDATE "MatchResult" SET "matchedSkills" = ARRAY[]::TEXT[] WHERE "matchedSkills" IS NULL;
UPDATE "MatchResult" SET "missingSkills" = ARRAY[]::TEXT[] WHERE "missingSkills" IS NULL;
UPDATE "Vacancy" SET "mandatoryRequirements" = ARRAY[]::TEXT[] WHERE "mandatoryRequirements" IS NULL;
