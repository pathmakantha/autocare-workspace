CREATE TABLE "ScanConfirmation" (
    "userId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "digest" TEXT NOT NULL,
    "recordId" TEXT,
    "documentId" TEXT,
    "reminderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY ("userId", "requestId")
);
CREATE INDEX "ScanConfirmation_vehicleId_idx" ON "ScanConfirmation"("vehicleId");
