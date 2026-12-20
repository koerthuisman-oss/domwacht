import { cityLight } from "#lib/city-light";
import { expect, test } from "vite-plus/test";

test("Utrecht sunlight travels from east to west across the southern sky", () => {
  expect(cityLight(new Date("2026-06-21T06:00Z")).direction.x).toBeGreaterThan(0);
  expect(cityLight(new Date("2026-06-21T17:00Z")).direction.x).toBeLessThan(0);
  const noon = cityLight(new Date("2026-06-21T12:00Z"));
  expect(noon.direction.y).toBeLessThan(0);
  expect(noon.direct).toBeGreaterThan(0);
  expect(noon.aerialShade).toBe(0);
  expect(noon.daylight).toBe(1);
});

test("twilight retains sky light after direct sunlight fades", () => {
  const dusk = cityLight(new Date("2026-12-21T15:45Z"));
  expect(dusk.direct).toBe(0);
  expect(dusk.daylight).toBeGreaterThan(0);
  expect(dusk.daylight).toBeLessThan(1);
  const night = cityLight(new Date("2026-12-21T00:00Z"));
  expect(dusk.aerialShade).toBeGreaterThan(0);
  expect(night.aerialShade).toBeGreaterThan(dusk.aerialShade);
  expect(night.direct).toBe(0);
  expect(night.daylight).toBe(0);
});
