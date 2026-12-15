ALTER TABLE "User" ADD COLUMN "homePlusUntil" TIMESTAMP(3);
ALTER TABLE "Document" ADD COLUMN "attachmentGroupId" TEXT;
CREATE INDEX "Document_vehicleId_attachmentGroupId_idx" ON "Document"("vehicleId", "attachmentGroupId");
