ALTER TABLE "User"
  ADD COLUMN "suspendedAt" TIMESTAMP(3),
  ADD COLUMN "manualPlanUntil" TIMESTAMP(3),
  ADD COLUMN "manualBillingPeriod" TEXT,
  ADD COLUMN "vehicleLimitOverride" INTEGER;
ALTER TABLE "User" ADD CONSTRAINT "User_vehicleLimitOverride_check"
  CHECK ("vehicleLimitOverride" BETWEEN 1 AND 100);
CREATE TABLE "PlanConfig" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "vehicleLimit" INTEGER NOT NULL CHECK ("vehicleLimit" BETWEEN 1 AND 100),
  "manualGrantsEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "PlanConfig" ("id", "vehicleLimit") VALUES ('free', 1), ('home', 3), ('homePlus', 10);
CREATE TABLE "AdminAuditLog" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "actorId" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "before" JSONB NOT NULL,
  "after" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "AdminAuditLog_targetId_createdAt_idx" ON "AdminAuditLog" ("targetId", "createdAt");
