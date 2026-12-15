import { linksFor } from "#lib/correlate";
import { offset } from "#lib/geo";
import type { Aircraft, Incident, LonLat, NewsItem, RoadEvent, Vehicle } from "#lib/types";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";
import { heading, place } from "./arbitraries";

const minute = 60_000;
const now = 1_800_000_000_000;

const near = (around: LonLat) =>
  fc
    .tuple(heading(), fc.double({ min: 0, max: 8000, noNaN: true }))
    .map(([h, m]) => offset(around, h, m));

const incident = () =>
  fc.record({
    id: fc.string(),
    time: fc.integer({ min: now - 3 * 60 * minute, max: now }),
    discipline: fc.constantFrom("ambulance", "brandweer", "politie", "knrm", "other"),
    priority: fc.constantFrom(1, 2, 3, null),
    message: fc.string(),
    units: fc.constant([]),
    place: fc.option(
      fc.record({
        name: fc.constantFrom("Biltstraat, Utrecht", "Oudegracht, Utrecht", "Utrecht", "a, b"),
        lon: fc.constant(5.12),
        lat: fc.constant(52.09),
        precision: fc.constantFrom("street", "town"),
      }),
    ),
  }) satisfies fc.Arbitrary<Incident>;

const center = { lon: 5.12, lat: 52.09 };

// within about 8 km of the incident
const nearLon = () => fc.double({ min: 5.0, max: 5.24, noNaN: true });
const nearLat = () => fc.double({ min: 52.02, max: 52.16, noNaN: true });

const key = (links: ReturnType<typeof linksFor>) =>
  links.map((l) => `${l.kind}:${l.label}`).toSorted();

const context = () =>
  fc.record({
    vehicles: fc.array(
      fc.record({
        id: fc.string(),
        line: fc.constantFrom("2", "12", "28"),
        kind: fc.constant("bus"),
        operator: fc.constant("qbuzz"),
        path: near(center).map((at) => ({ from: at, via: [], to: at, departAt: 0, arriveAt: 0 })),
        delay: fc.option(fc.integer({ min: -300, max: 900 })),
        estimated: fc.boolean(),
      }) satisfies fc.Arbitrary<Vehicle>,
    ),
    roads: fc.array(
      fc.record({
        id: fc.string(),
        kind: fc.constantFrom(
          "file",
          "ongeval",
          "obstakel",
          "afsluiting",
          "werk",
          "brug",
          "overig",
        ),
        description: fc.string(),
        start: fc.constant(null),
        end: fc.constant(null),
        lon: nearLon(),
        lat: nearLat(),
      }) satisfies fc.Arbitrary<RoadEvent>,
    ),
    aircraft: fc.array(
      fc.record({
        id: fc.string(),
        callsign: fc.string(),
        type: fc.string(),
        registration: fc.string(),
        helicopter: fc.boolean(),
        trauma: fc.boolean(),
        altitude: fc.nat(),
        speed: fc.nat(),
        heading: heading(),
        lon: nearLon(),
        lat: nearLat(),
      }) satisfies fc.Arbitrary<Aircraft>,
    ),
    news: fc.array(
      fc.record({
        id: fc.string(),
        source: fc.constantFrom("rtv utrecht", "ad"),
        title: fc.constantFrom("brand aan de biltstraat", "ongeluk op de oudegracht", "niets"),
        url: fc.constant(""),
        time: fc.integer({ min: now - 3 * 60 * minute, max: now }),
      }) satisfies fc.Arbitrary<NewsItem>,
    ),
    now: fc.constant(now),
  });

test("no links without a place, or once the incident is over an hour and a half old", () => {
  fc.assert(
    fc.property(incident(), context(), (i, c) => {
      if (!i.place || now - i.time > 90 * minute) {
        expect(linksFor(i, c)).toEqual([]);
      }
    }),
  );
});

test("each kind and label shows once", () => {
  fc.assert(
    fc.property(incident(), context(), (i, c) => {
      const keys = linksFor(i, c).map((link) => `${link.kind}:${link.label}`);
      expect(new Set(keys).size).toBe(keys.length);
    }),
  );
});

test("a town is too rough for links by distance, only a helicopter can link to it", () => {
  fc.assert(
    fc.property(incident(), context(), (i, c) => {
      if (i.place?.precision === "town") {
        expect(linksFor(i, c).every((link) => link.kind === "heli")).toBe(true);
      }
    }),
  );
});

test("a helicopter only links to an urgent ambulance call", () => {
  fc.assert(
    fc.property(incident(), context(), (i, c) => {
      if (i.discipline !== "ambulance" || i.priority !== 1) {
        expect(linksFor(i, c).some((link) => link.kind === "heli")).toBe(false);
      }
    }),
  );
});

test("the order of the feeds does not change the links", () => {
  fc.assert(
    fc.property(incident(), context(), (i, c) => {
      const reversed = {
        ...c,
        vehicles: c.vehicles.toReversed(),
        roads: c.roads.toReversed(),
        aircraft: c.aircraft.toReversed(),
        news: c.news.toReversed(),
      };
      expect(key(linksFor(i, reversed))).toEqual(key(linksFor(i, c)));
    }),
  );
});

test("things far away never link", () => {
  fc.assert(
    fc.property(incident(), context(), place(), (i, c, far) => {
      fc.pre(Math.abs(far.lat - center.lat) > 0.1);
      const before = linksFor(i, c).length;

      // the generated values are new for each run, so they can be moved in place
      for (const vehicle of c.vehicles) {
        vehicle.path = { from: far, via: [], to: far, departAt: 0, arriveAt: 0 };
      }

      for (const thing of [...c.roads, ...c.aircraft]) {
        thing.lon = far.lon;
        thing.lat = far.lat;
      }

      const after = linksFor(i, c);
      expect(after.every((l) => l.kind === "nieuws")).toBe(true);
      expect(before).toBeGreaterThanOrEqual(after.length);
    }),
  );
});
