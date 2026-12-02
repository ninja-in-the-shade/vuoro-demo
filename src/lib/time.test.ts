import { formatClock, formatTimeRange } from "@/lib/format-time";
import {
  isWithinScheduleDay,
  minutesToTime,
  normalizeMinutesForDisplay,
  snapTimeToScheduleStep,
  MAX_SCHEDULE_MINUTE,
  MINUTES_PER_DAY,
} from "@/lib/time";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(isWithinScheduleDay(0), "midnight ok");
assert(isWithinScheduleDay(MAX_SCHEDULE_MINUTE), "23:59 ok");
assert(!isWithinScheduleDay(MINUTES_PER_DAY), "24:00 not ok");
assert(!isWithinScheduleDay(-1), "negative not ok");

assert(minutesToTime(25 * 60) === "25:00", "minutesToTime still formats raw");
assert(
  formatClock("25:30") === "01:30",
  "formatClock folds >=24h for display"
);
assert(normalizeMinutesForDisplay(25 * 60 + 30) === 90, "normalize 25:30 -> 90 min");

assert(snapTimeToScheduleStep("10:03") === "10:05", "snapTime 10:03");
assert(snapTimeToScheduleStep("10:02") === "10:00", "snapTime 10:02");
assert(
  formatTimeRange("10:03", "12:07") === "10:05–12:05",
  "formatTimeRange snaps to 5 min"
);

console.log("time.test.ts ok");