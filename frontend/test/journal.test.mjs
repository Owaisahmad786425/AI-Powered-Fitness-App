import test from "node:test";
import assert from "node:assert/strict";
import {
  localDateTime,
  readDevice,
  sampleJournal,
  sorted,
  storeWorkout,
  summarize,
  weekOf,
} from "../src/journal.js";

const monday = new Date(2026, 10, 30, 9, 30);
const entry = {
  type: "RUNNING",
  duration: 30,
  caloriesBurned: null,
  startTime: localDateTime(monday),
  additionalMetrics: {},
};

test("weekly summaries use local Monday to Sunday boundaries and preserve missing calories", () => {
  const rows = [
    entry,
    { ...entry, startTime: "2026-11-29T23:59" },
    { ...entry, startTime: "2026-12-06T23:59" },
  ];
  const result = summarize(rows, weekOf(monday));
  assert.deepEqual(result.minutes, [30, 0, 0, 0, 0, 0, 30]);
  assert.equal(result.days, 2);
  assert.equal(result.calorieEntries, 0);
  assert.equal(summarize(rows, weekOf(monday, -1)).sessions, 1);
});

test("separate device writes survive reload and ignore unrelated storage", () => {
  const values = new Map([["another-app", "{}"]]);
  const storage = {
    get length() {
      return values.size;
    },
    key: (i) => [...values.keys()][i],
    getItem: (k) => values.get(k),
    setItem: (k, v) => values.set(k, v),
  };
  const a = storeWorkout(storage, entry);
  const b = storeWorkout(storage, { ...entry, startTime: "2026-12-01T12:00" });
  assert.deepEqual(
    readDevice(storage).map((row) => row.id),
    [b.id, a.id],
  );
  assert.equal(readDevice(storage)[1].caloriesBurned, null);
});

test("legacy responses fall back to creation time and samples stay outside personal storage", () => {
  const older = { ...entry, startTime: null, createdAt: "2026-11-20T12:00" };
  assert.deepEqual(sorted([older, entry]), [entry, older]);
  const sample = sampleJournal(monday);
  assert.ok(sample.workouts.every((row) => row.id.startsWith("sample-")));
  assert.ok(
    sample.workouts.some((row) => row.id === sample.insights[0].activityId),
  );
});
