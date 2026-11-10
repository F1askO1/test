import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seasonBounds,
  periodActivities,
  dailyActivity,
} from "../frontend/src/activity-data";
import { analyze } from "../shared/track";
import type { Session } from "../frontend/src/api";
const make = (
  day: string,
  source: Session["source"] = "gps",
  drop: number | null = null,
  distance = 100,
): Session => ({
  id: crypto.randomUUID(),
  source,
  resort: "",
  trip: "",
  started_at: new Date(day + "T12:00:00").getTime(),
  analysis: { ...analyze([]), distance, drop },
});
test("season and calendar year differ; demo and future seasons are excluded", () => {
  const now = new Date("2026-11-10T12:00:00").getTime(),
    past = make("2026-02-01"),
    current = make("2026-11-01"),
    demo = make("2026-11-02", "demo"),
    future = make("2027-07-01");
  assert.deepEqual(
    periodActivities([past, current, demo, future], "season", now).map(
      (s) => s.id,
    ),
    [current.id],
  );
  assert.deepEqual(
    periodActivities([past, current, demo, future], "year", now).map(
      (s) => s.id,
    ),
    [past.id, current.id],
  );
  assert.equal(seasonBounds(now).label, "Сезон 2026/27");
  assert.equal(
    seasonBounds(new Date("2026-06-30T12:00:00").getTime()).label,
    "Сезон 2025/26",
  );
});
test("daily records aggregate sessions per local day and keep absent altitude unknown", () => {
  const result = dailyActivity([
    make("2026-11-10", "gps", 120, 1000),
    make("2026-11-10", "gpx", 180, 2000),
    make("2026-11-11", "gps", null, 50),
  ]);
  assert.equal(result.length, 2);
  assert.deepEqual(result[0][1], { distance: 3000, drop: 300 });
  assert.equal(result[1][1].drop, null);
});

import { exportGpx } from "../frontend/src/gpx-export";
import { parseGpx } from "../backend/src/gpx";
test("GPX export round-trip retains positions, UTC times, missing altitude and signal gaps", () => {
  const t = Date.UTC(2026, 10, 10),
    points = [
      { lat: 43, lon: 41, t, alt: 3000 },
      { lat: 43.001, lon: 41.001, t: t + 10000, alt: null },
      { lat: 43.002, lon: 41.002, t: t + 20000, breakBefore: true, alt: 2990 },
    ];
  const xml = exportGpx(points, "<Склон & Лес>");
  assert.ok(xml.includes("&lt;Склон &amp; Лес&gt;"));
  const back = parseGpx(Buffer.from(xml));
  assert.equal(back.length, 3);
  for (let i = 0; i < 3; i++) {
    assert.equal(back[i].lat, points[i].lat);
    assert.equal(back[i].lon, points[i].lon);
    assert.equal(back[i].t, points[i].t);
  }
  assert.equal(back[1].alt, null);
  assert.equal(back[2].breakBefore, true);
  assert.deepEqual(points[1], {
    lat: 43.001,
    lon: 41.001,
    t: t + 10000,
    alt: null,
  });
});

import { includesTerrain } from "../frontend/src/activity-data";
test("type switches keep old records unknown and combine genuine classifications without inventing freeride", () => {
  const old = { ...make("2026-11-10").analysis };
  // Legacy records predate terrain analysis; an empty *modern* analysis is not
  // the same fixture (it explicitly has zero unclassified movement).
  delete old.terrain;
  assert.equal(includesTerrain(old, "unknown"), true);
  assert.equal(includesTerrain(old, "off_piste"), false);
  assert.equal(includesTerrain(old, ""), false);
  assert.equal(includesTerrain(old, "piste,unknown"), true);
  const classified = {
    ...old,
    terrain: {
      pisteDistance: 100,
      offPisteDistance: 0,
      unknownShare: 0,
    } as NonNullable<Session["analysis"]["terrain"]>,
  };
  assert.equal(includesTerrain(classified, "unknown"), false);
  assert.equal(includesTerrain(classified, "piste"), true);
  assert.equal(includesTerrain(classified, "off_piste"), false);
  assert.equal(includesTerrain(classified, "all"), true);
});
