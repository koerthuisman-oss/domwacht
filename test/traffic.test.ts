import { readMeasurements } from "#lib/traffic.server";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

/** one measured value, as ndw writes it */
const value = (index: number, data: string) =>
  `<measuredValue index="${index}"><measuredValue>${data}</measuredValue></measuredValue>`;

/**
 * a loop's measurements as ndw writes them, with lanes as [vehicles, speed], -1 without one.
 * the provinces put the vehicles in the speed, rijkswaterstaat in a flow before it
 */
const site = (id: string, lanes: Array<[number, number]>, flows: boolean) =>
  `<siteMeasurements><measurementSiteReference id="${id}" version="1"/>` +
  lanes
    .map(([count, speed], index) =>
      flows
        ? value(
            2 * index,
            `<basicData xsi:type="TrafficFlow"><vehicleFlow><vehicleFlowRate>${count}` +
              `</vehicleFlowRate></vehicleFlow></basicData>`,
          ) +
          value(
            2 * index + 1,
            `<basicData xsi:type="TrafficSpeed"><averageVehicleSpeed><speed>${speed}</speed>` +
              `</averageVehicleSpeed></basicData>`,
          )
        : value(
            index,
            `<basicData xsi:type="TrafficSpeed"><averageVehicleSpeed ` +
              `numberOfInputValuesUsed="${count}" standardDeviation="3.5"><speed>${speed}</speed>` +
              `</averageVehicleSpeed></basicData>`,
          ),
    )
    .join("") +
  `</siteMeasurements>`;

const lane = () =>
  fc.tuple(fc.nat(60), fc.oneof(fc.constant(-1), fc.integer({ min: 0, max: 160 })));

const sites = () =>
  fc.uniqueArray(
    fc.record({
      id: fc.stringMatching(/^[A-Z0-9_]{1,12}$/),
      lanes: fc.array(lane(), { maxLength: 4 }),
      flows: fc.boolean(),
    }),
    { selector: ({ id }) => id, maxLength: 12 },
  );

/** the whole file at once, the way the pieces have to add up to */
function readWhole(text: string, ids: Set<string>) {
  const speeds: Record<string, number> = {};
  readMeasurements(text, ids, speeds);
  return speeds;
}

test("the speed is the mean of the lanes that measured, by how many vehicles each did", () => {
  fc.assert(
    fc.property(sites(), (all) => {
      const text = all.map(({ id, lanes, flows }) => site(id, lanes, flows)).join("");
      const speeds = readWhole(text, new Set(all.map(({ id }) => id)));

      for (const { id, lanes } of all) {
        const measured = lanes.filter(([count, speed]) => count > 0 && speed >= 0);
        const vehicles = measured.reduce((sum, [count]) => sum + count, 0);
        const expected =
          measured.reduce((sum, [count, speed]) => sum + count * speed, 0) / vehicles;

        expect(speeds[id]).toBe(vehicles > 0 ? Math.round(expected) : undefined);
      }
    }),
  );
});

test("only the loops asked for are read", () => {
  fc.assert(
    fc.property(sites(), fc.func(fc.boolean()), (all, wanted) => {
      const ids = new Set(all.filter(({ id }) => wanted(id)).map(({ id }) => id));
      const text = all.map(({ id, lanes, flows }) => site(id, lanes, flows)).join("");

      expect(Object.keys(readWhole(text, ids)).every((id) => ids.has(id))).toBe(true);
    }),
  );
});

test("the file read in pieces, cut anywhere, gives the same speeds as read whole", () => {
  fc.assert(
    fc.property(sites(), fc.array(fc.nat(), { maxLength: 20 }), (all, cuts) => {
      const ids = new Set(all.map(({ id }) => id));
      const text = all.map(({ id, lanes, flows }) => site(id, lanes, flows)).join("");
      const at = [...new Set(cuts.map((cut) => cut % (text.length + 1)))].toSorted((a, b) => a - b);
      const pieces = [0, ...at].map((start, index) => text.slice(start, at[index] ?? text.length));

      const speeds: Record<string, number> = {};
      let rest = "";

      for (const piece of pieces) {
        rest = readMeasurements(rest + piece, ids, speeds);
      }

      expect(speeds).toEqual(readWhole(text, ids));
      expect(rest).toBe("");
    }),
  );
});
