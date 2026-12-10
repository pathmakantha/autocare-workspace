-- Session revocation counter: bumped whenever a user's credentials change, which
-- invalidates every previously issued session token (they embed this value).
-- Idempotent so it is safe against a database that was previously `db push`ed.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0;
