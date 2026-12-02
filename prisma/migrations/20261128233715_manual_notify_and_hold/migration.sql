-- AlterTable
ALTER TABLE "ShiftChange" ADD COLUMN "deliveredAt" DATETIME;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CleaningShift" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT,
    "cleanerId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "placement" TEXT NOT NULL DEFAULT 'CLEANING',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CleaningShift_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CleaningShift_cleanerId_fkey" FOREIGN KEY ("cleanerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_CleaningShift" ("cleanerId", "createdAt", "customerId", "date", "endTime", "id", "startTime", "status", "type", "updatedAt") SELECT "cleanerId", "createdAt", "customerId", "date", "endTime", "id", "startTime", "status", "type", "updatedAt" FROM "CleaningShift";
DROP TABLE "CleaningShift";
ALTER TABLE "new_CleaningShift" RENAME TO "CleaningShift";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
