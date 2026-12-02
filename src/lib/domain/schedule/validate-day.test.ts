import { validateDayBlocks } from "./validate-day";

async function run() {
  const warnings = await validateDayBlocks([
    {
      id: "1",
      blockType: "CLEANING",
      startTime: "08:00",
      endTime: "10:00",
      fromCustomerId: "a",
      toCustomerId: "a",
      sortOrder: 0,
      shift: { placement: "CLEANING", customerId: "a" },
    },
    {
      id: "3",
      blockType: "CLEANING",
      startTime: "10:05",
      endTime: "11:15",
      fromCustomerId: "b",
      toCustomerId: "b",
      sortOrder: 1,
      shift: { placement: "CLEANING", customerId: "b" },
    },
  ]);

  const shortTravel = warnings.filter((w) => w.code === "SHORT_TRAVEL");
  if (shortTravel.length === 0) {
    console.warn("Testi: odotettiin SHORT_TRAVEL lyhyellä välillä");
  }

  const abutting = await validateDayBlocks([
    {
      id: "a1",
      blockType: "CLEANING",
      startTime: "08:00",
      endTime: "10:00",
      sortOrder: 0,
      shift: { placement: "CLEANING", customerId: "a" },
    },
    {
      id: "b1",
      blockType: "CLEANING",
      startTime: "10:00",
      endTime: "12:00",
      sortOrder: 1,
      shift: { placement: "CLEANING", customerId: "b" },
    },
  ]);
  const zeroGapShort = abutting.filter((w) => w.code === "SHORT_TRAVEL");
  if (zeroGapShort.length === 0) {
    throw new Error("Odotettiin SHORT_TRAVEL kun asiakkaiden välinen matka puuttuu (0 min väli)");
  }

  console.log("validate-day test ok, warnings:", warnings.length);
}

run();