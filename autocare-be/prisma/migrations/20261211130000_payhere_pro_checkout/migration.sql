CREATE TABLE "ProCheckout" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "mode" TEXT NOT NULL,
  "subscriptionId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "paidUntil" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ProCheckout_userId_mode_createdAt_idx" ON "ProCheckout"("userId", "mode", "createdAt");
CREATE UNIQUE INDEX "ProCheckout_mode_subscriptionId_key" ON "ProCheckout"("mode", "subscriptionId");
