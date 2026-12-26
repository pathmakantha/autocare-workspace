-- AlterTable
ALTER TABLE "ProCheckout" ADD COLUMN     "checkoutSessionId" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'LKR',
ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "period" TEXT NOT NULL DEFAULT 'month',
ADD COLUMN     "plan" TEXT NOT NULL DEFAULT 'home',
ADD COLUMN     "productId" TEXT,
ADD COLUMN     "providerStatus" TEXT;

-- CreateTable
CREATE TABLE "DodoWebhookEvent" (
    "mode" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DodoWebhookEvent_pkey" PRIMARY KEY ("mode","id")
);

-- CreateIndex
CREATE INDEX "ProCheckout_checkoutSessionId_idx" ON "ProCheckout"("checkoutSessionId");

