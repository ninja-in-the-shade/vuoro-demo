-- CreateTable
CREATE TABLE "CleanerDayPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cleanerId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "lunchStart" TEXT NOT NULL,
    "lunchEnd" TEXT NOT NULL,
    "lunchSource" TEXT NOT NULL DEFAULT 'AUTO'
);

-- CreateIndex
CREATE UNIQUE INDEX "CleanerDayPlan_cleanerId_date_key" ON "CleanerDayPlan"("cleanerId", "date");
