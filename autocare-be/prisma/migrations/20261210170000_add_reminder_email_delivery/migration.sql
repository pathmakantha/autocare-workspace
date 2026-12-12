CREATE TABLE "ReminderEmailDelivery" (
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    CONSTRAINT "ReminderEmailDelivery_pkey" PRIMARY KEY ("userId", "day"),
    CONSTRAINT "ReminderEmailDelivery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ReminderEmailDelivery_day_idx" ON "ReminderEmailDelivery"("day");
