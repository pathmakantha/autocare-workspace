-- AlterTable
ALTER TABLE "AdminAuditLog" ADD COLUMN     "actorEmail" TEXT;

-- AlterTable
ALTER TABLE "DodoWebhookEvent" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "checkoutId" TEXT,
ADD COLUMN     "errorCode" TEXT,
ADD COLUMN     "issue" TEXT,
ADD COLUMN     "lastAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "paymentId" TEXT,
ADD COLUMN     "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PROCESSED',
ADD COLUMN     "subscriptionId" TEXT,
ALTER COLUMN "processedAt" DROP NOT NULL;

-- AlterTable
ALTER TABLE "ProCheckout" ADD COLUMN     "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nextBillingAt" TIMESTAMP(3),
ADD COLUMN     "recurringAmount" INTEGER,
ADD COLUMN     "syncedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BillingPayment" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "providerPaymentId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "checkoutId" TEXT,
    "userId" TEXT,
    "plan" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "tax" INTEGER,
    "refundStatus" TEXT NOT NULL DEFAULT 'none',
    "refundedAmount" INTEGER,
    "refundedAt" TIMESTAMP(3),
    "disputeStatus" TEXT,
    "failureCode" TEXT,
    "settlementCurrency" TEXT,
    "settlementAmount" INTEGER,
    "feeAmount" INTEGER,
    "netAmount" INTEGER,
    "paidAt" TIMESTAMP(3) NOT NULL,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BillingPayment_mode_paidAt_idx" ON "BillingPayment"("mode", "paidAt");

-- CreateIndex
CREATE INDEX "BillingPayment_userId_idx" ON "BillingPayment"("userId");

-- CreateIndex
CREATE INDEX "BillingPayment_subscriptionId_idx" ON "BillingPayment"("subscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_mode_providerPaymentId_key" ON "BillingPayment"("mode", "providerPaymentId");

-- CreateIndex
CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "DodoWebhookEvent_mode_status_receivedAt_idx" ON "DodoWebhookEvent"("mode", "status", "receivedAt");

-- AddForeignKey
ALTER TABLE "BillingPayment" ADD CONSTRAINT "BillingPayment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

