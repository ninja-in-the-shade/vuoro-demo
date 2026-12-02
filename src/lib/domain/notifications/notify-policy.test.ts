import { shouldRecordInsertForProfile } from "./notify-policy";

if (!shouldRecordInsertForProfile("FIRST_VISIT")) {
  throw new Error("FIRST_VISIT pitäisi vaatia insert-ilmoituksen");
}
if (shouldRecordInsertForProfile("RECURRING")) {
  throw new Error("RECURRING ei pitäisi vaatia insert-ilmoitusta");
}

console.log("notify-policy.test.ts ok");