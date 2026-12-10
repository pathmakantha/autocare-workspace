-- Creates the two tables the document vault and password-reset flows depend on.
--
-- These models were added to schema.prisma without a matching migration, so any
-- database provisioned with `prisma migrate deploy` was missing them and both
-- features failed at runtime. Written idempotently (IF NOT EXISTS, guarded
-- constraint adds) so it is also safe to run against an existing database where
-- the tables were created directly with `prisma db push`.

CREATE TABLE IF NOT EXISTS "Document" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "fileData" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "extractedExpiry" TIMESTAMP(3),
    "extractedIssuer" TEXT,
    "referenceNumber" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- Only the bcrypt hash of an emailed reset code is stored, so a database leak does
-- not hand an attacker working reset codes.
CREATE TABLE IF NOT EXISTS "PasswordResetCode" (
    "id" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "PasswordResetCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Document_vehicleId_idx" ON "Document"("vehicleId");
CREATE INDEX IF NOT EXISTS "Document_userId_idx" ON "Document"("userId");
CREATE INDEX IF NOT EXISTS "PasswordResetCode_userId_idx" ON "PasswordResetCode"("userId");

-- ADD CONSTRAINT has no IF NOT EXISTS form, so each one is guarded explicitly.
-- ON DELETE CASCADE matters here: deleting a user must take their stored documents
-- and any outstanding reset codes with it, not leave them orphaned.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Document_vehicleId_fkey') THEN
        ALTER TABLE "Document" ADD CONSTRAINT "Document_vehicleId_fkey"
            FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Document_userId_fkey') THEN
        ALTER TABLE "Document" ADD CONSTRAINT "Document_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PasswordResetCode_userId_fkey') THEN
        ALTER TABLE "PasswordResetCode" ADD CONSTRAINT "PasswordResetCode_userId_fkey"
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
