-- Nullable columns preserve existing subscriptions.
ALTER TABLE "ProCheckout"
  ADD COLUMN "changeProductId" TEXT,
  ADD COLUMN "changePlan" TEXT,
  ADD COLUMN "changePeriod" TEXT,
  ADD COLUMN "changePaymentId" TEXT,
  ADD COLUMN "changeEffectiveAt" TIMESTAMP(3),
  ADD COLUMN "changeExpiresAt" TIMESTAMP(3),
  ADD COLUMN "upgradePaymentId" TEXT,
  ADD COLUMN "upgradeBaseUntil" TIMESTAMP(3);
