import { maxAddresses, readAddresses } from "#lib/geocode.server";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

/** a result as pdok's locatieserver writes it */
const doc = fc.record({
  id: fc.string({ minLength: 1 }),
  type: fc.constantFrom("adres", "weg", "woonplaats"),
  weergavenaam: fc.constantFrom(
    "Nauwe Watersteeg, Utrecht",
    "Nauwe Watersteeg 1, 3511ZJ Utrecht",
    "Oudegracht, Utrecht",
    "Domplein 9, 3512JC Utrecht",
    "Zeist",
    "De Meern",
    "Amersfoort",
    "Stationsplein, Amersfoort",
  ),
  lon: fc.double({ min: 4.79, max: 5.63, noNaN: true }),
  lat: fc.double({ min: 51.85, max: 52.31, noNaN: true }),
});

type Doc = typeof doc extends fc.Arbitrary<infer T> ? T : never;

const answer = (docs: Array<Doc>) => ({
  response: {
    docs: docs.map(({ lon, lat, ...rest }) => ({ ...rest, centroide_ll: `POINT(${lon} ${lat})` })),
  },
});

test("each name comes back once, in pdok's order, and no more than fit", () => {
  fc.assert(
    fc.property(fc.array(doc, { maxLength: 20 }), (docs) => {
      const names = readAddresses(answer(docs)).map((address) => address.name);
      const expected = [...new Set(docs.map((d) => d.weergavenaam))].slice(0, maxAddresses);
      expect(names).toEqual(expected);
    }),
  );
});

test("a result lands where pdok put it", () => {
  fc.assert(
    fc.property(doc, (one) => {
      const [address] = readAddresses(answer([one]));
      expect(address?.lon).toBeCloseTo(one.lon, 6);
      expect(address?.lat).toBeCloseTo(one.lat, 6);
      expect(address?.kind).toBe(one.type);
    }),
  );
});

test("an answer of another shape is refused, not shown as nowhere", () => {
  expect(() => readAddresses({ response: { docs: [{ weergavenaam: "Zeist" }] } })).toThrow(
    /invalid/i,
  );
});
