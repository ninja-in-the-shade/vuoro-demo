import {
  normalizeTimeInput,
  parseLooseTimeInput,
} from "@/lib/parse-time-input";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(parseLooseTimeInput("9:30") === "09:30", "9:30");
assert(parseLooseTimeInput("0930") === "09:30", "0930");
assert(parseLooseTimeInput("9.30") === "09:30", "9.30");
assert(normalizeTimeInput("bad", "08:00") === "08:00", "fallback");
assert(normalizeTimeInput("10:07", "08:00") === "10:05", "snap to 5 min");
assert(normalizeTimeInput("10:08", "08:00") === "10:10", "snap to 5 min round");

console.log("parse-time-input.test.ts ok");