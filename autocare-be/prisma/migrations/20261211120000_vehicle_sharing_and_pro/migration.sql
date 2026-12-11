ALTER TABLE "User" ADD COLUMN "proUntil" TIMESTAMP(3);

CREATE TABLE "VehicleShare" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "vehicleId" TEXT NOT NULL REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "email" TEXT NOT NULL,
  "canEdit" BOOLEAN NOT NULL DEFAULT false,
  "tokenHash" TEXT,
  "expiresAt" TIMESTAMP(3),
  "recipientId" TEXT REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "VehicleShare_tokenHash_key" ON "VehicleShare"("tokenHash");
CREATE UNIQUE INDEX "VehicleShare_vehicleId_email_key" ON "VehicleShare"("vehicleId", "email");
CREATE INDEX "VehicleShare_recipientId_idx" ON "VehicleShare"("recipientId");
