CREATE TABLE "AppFeedback" (
    "id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "message" TEXT,
    "platform" TEXT NOT NULL,
    "appVersion" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    CONSTRAINT "AppFeedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AppFeedback_createdAt_idx" ON "AppFeedback"("createdAt");
CREATE INDEX "AppFeedback_userId_idx" ON "AppFeedback"("userId");
ALTER TABLE "AppFeedback" ADD CONSTRAINT "AppFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
