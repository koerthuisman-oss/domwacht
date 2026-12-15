import { formatAge, formatDelay } from "#lib/format";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

const time = () => fc.integer({ min: 0, max: 4e12 });

test("formatDelay reads back as the seconds it was given", () => {
  fc.assert(
    fc.property(fc.integer({ min: -1e6, max: 1e6 }), (seconds) => {
      const [, sign, minutes, rest] = /^([+−])(\d+):(\d\d)$/.exec(formatDelay(seconds)) ?? [];
      const back = (sign === "−" ? -1 : 1) * (Number(minutes) * 60 + Number(rest));
      expect(back).toBe(seconds);
    }),
  );
});

const units = new Map([
  ["s", 1],
  ["m", 60],
  ["h", 3600],
]);

/** "12m" as 720 */
function secondsOf(text: string) {
  const [, amount = "", unit = ""] = /^(\d+)([smh])$/.exec(text) ?? [];
  return Number(amount) * (units.get(unit) ?? Number.NaN);
}

test("formatAge is never negative, and grows with the age", () => {
  fc.assert(
    fc.property(time(), time(), time(), (at, a, b) => {
      const [younger, older] = a <= b ? [a, b] : [b, a];
      expect(formatAge(at, at - older)).toBe("0s");
      expect(secondsOf(formatAge(at, at + younger))).toBeLessThanOrEqual(
        secondsOf(formatAge(at, at + older)),
      );
    }),
  );
});
