import test from "node:test";
import assert from "node:assert/strict";
import { calendar, add, rp } from "../src/lib/date.ts";
test("hari sekolah, libur, sabtu dan pergantian tahun", () => {
  const week = (off = [], days = [1, 2, 3, 4, 5]) =>
    calendar(
      "2027-02-01",
      "2027-02-07",
      off.map((i) => ({ date: "2027-02-0" + i, is_effective: false })),
      days,
    ).filter((d) => d.counted).length;
  assert.deepEqual(
    [
      week(),
      week([2, 3]),
      week([6]),
      week([1, 2, 3, 4, 5]),
      week([], [1, 2, 3, 4, 5, 6]),
    ],
    [5, 3, 5, 0, 6],
  );
  assert.equal(add("2026-12-31", 1), "2027-01-01");
  assert.equal(rp("9007199254740993"), "Rp9.007.199.254.740.993");
});
