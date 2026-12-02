-- AlterTable
ALTER TABLE "ShiftChange" ADD COLUMN "cleanerNotifiedAt" DATETIME;
ALTER TABLE "ShiftChange" ADD COLUMN "customerNotifiedAt" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ScheduleBlock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shiftId" TEXT,
    "cleanerId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "blockType" TEXT NOT NULL,
    "blockSource" TEXT NOT NULL DEFAULT 'AUTO',
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "fromCustomerId" TEXT,
    "toCustomerId" TEXT,
    CONSTRAINT "ScheduleBlock_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CleaningShift" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ScheduleBlock" ("blockType", "cleanerId", "date", "endTime", "fromCustomerId", "id", "shiftId", "sortOrder", "startTime", "toCustomerId") SELECT "blockType", "cleanerId", "date", "endTime", "fromCustomerId", "id", "shiftId", "sortOrder", "startTime", "toCustomerId" FROM "ScheduleBlock";
DROP TABLE "ScheduleBlock";
ALTER TABLE "new_ScheduleBlock" RENAME TO "ScheduleBlock";
CREATE INDEX "ScheduleBlock_cleanerId_date_idx" ON "ScheduleBlock"("cleanerId", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
