-- Account-wide preferences, fuel fills and Fuel Pass QRs, which used to live only on the device.
ALTER TABLE "User" ADD COLUMN "preferences" JSONB;

CREATE TABLE "FuelLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT,
    "date" TIMESTAMP(3) NOT NULL,
    "fuelType" TEXT NOT NULL,
    "litres" DOUBLE PRECISION NOT NULL,
    "pricePerLitre" DOUBLE PRECISION NOT NULL,
    "odometer" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vehicleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "FuelLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "FuelLog_userId_clientId_key" ON "FuelLog"("userId", "clientId");
CREATE INDEX "FuelLog_userId_date_idx" ON "FuelLog"("userId", "date");
ALTER TABLE "FuelLog" ADD CONSTRAINT "FuelLog_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FuelLog" ADD CONSTRAINT "FuelLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "FuelPass" (
    "vehicleId" TEXT NOT NULL,
    "qr" TEXT NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "FuelPass_pkey" PRIMARY KEY ("vehicleId")
);
CREATE INDEX "FuelPass_userId_idx" ON "FuelPass"("userId");
ALTER TABLE "FuelPass" ADD CONSTRAINT "FuelPass_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FuelPass" ADD CONSTRAINT "FuelPass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
