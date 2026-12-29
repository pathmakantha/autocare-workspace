ALTER TABLE "User" ADD COLUMN "trialClaimedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "trialEndsAt" TIMESTAMP(3);

CREATE TABLE "ExperienceConfig" (
  "id" TEXT NOT NULL,
  "onboardingEnabled" BOOLEAN NOT NULL DEFAULT true,
  "checklistEnabled" BOOLEAN NOT NULL DEFAULT true,
  "trialEnabled" BOOLEAN NOT NULL DEFAULT true,
  "trialDays" INTEGER NOT NULL DEFAULT 30,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExperienceConfig_pkey" PRIMARY KEY ("id")
);
