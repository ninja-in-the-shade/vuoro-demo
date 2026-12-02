import {
  detectChangeReason,
  notifyAudienceForReason,
  type ShiftSnapshot,
} from "./change-detection";
import { ShiftType } from "@prisma/client";

const base: ShiftSnapshot = {
  customerId: "c1",
  cleanerId: "u1",
  startTime: "10:00",
  endTime: "12:00",
  type: ShiftType.HOURLY,
};

const swappedCustomer: ShiftSnapshot = {
  ...base,
  customerId: "c2",
  startTime: "10:20",
  endTime: "12:20",
};

const reason = detectChangeReason(base, swappedCustomer, "UPDATE");
if (reason !== "customer_change") {
  throw new Error(`Odotettiin customer_change, saatiin ${reason}`);
}

const audience = notifyAudienceForReason("customer_change");
if (audience.customer || audience.cleaner) {
  throw new Error("customer_change ei saa kohdistaa viestejä oletuksena");
}

console.log("change-detection.test.ts ok");