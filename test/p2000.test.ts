import { parseDutchTime, parsePages, priorityOf } from "#lib/p2000.server";
// oxlint-disable-next-line import/no-namespace
import * as fc from "fast-check";
import { expect, test } from "vite-plus/test";

/** a time as p2000-online.net shows it: dd-mm-yyyy hh:mm:ss in dutch time */
function dutch(time: number) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Amsterdam",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(time)
      .map(({ type, value }) => [type, value]),
  );

  return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

const second = () => fc.integer({ min: 1.7e9, max: 1.9e9 }).map((s) => s * 1000);

test("a dutch time reads back as the moment it was, daylight saving time included", () => {
  fc.assert(
    fc.property(second(), (time) => {
      // when the clocks go back an hour, 02:00 to 03:00 happens twice and either is right
      const text = dutch(time);
      const back = parseDutchTime(text);
      expect(dutch(back)).toBe(text);
      expect([0, 3_600_000]).toContain(Math.abs(back - time));
      if (dutch(time + 3_600_000) !== text && dutch(time - 3_600_000) !== text) {
        expect(back).toBe(time);
      }
    }),
    // the hours around the changes, which a uniform pick of 6 years would hardly try
    {
      examples: [
        [Date.UTC(2026, 2, 29, 0, 30)],
        [Date.UTC(2026, 9, 24, 23, 30)],
        [Date.UTC(2026, 9, 25, 0, 30)],
        [Date.UTC(2026, 9, 25, 1, 30)],
      ],
    },
  );
});

const row = (time: string, discipline: string, message: string, units: Array<string>) =>
  `<tr><td class="DT">${time}</td><td class="Am">${discipline}</td><td class="Regio">Utrecht</td><td class="Md">${message}</td></tr>` +
  units.map((unit) => `<tr><td class="OmsAm">1234567 ${unit}</td></tr>`).join("");

const text = () => fc.stringMatching(/^[A-Za-z0-9 ,.-]{1,30}$/);

test("every page in the table comes out once, with all its pagers", () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.record({
          time: second().map(dutch),
          discipline: fc.constantFrom("Ambulance", "Brandweer", "Politie", "KNRM", "Lifeliner"),
          message: text(),
          units: fc.array(text(), { maxLength: 3 }),
        }),
        { maxLength: 10 },
      ),
      (pages) => {
        const html = `<table>${pages.map((p) => row(p.time, p.discipline, p.message, p.units)).join("")}</table>`;
        const incidents = parsePages(html);
        const ids = new Set(pages.map((p) => `${p.time}|${p.message.trim()}`));

        expect(incidents.map((incident) => incident.id).toSorted()).toEqual([...ids].toSorted());

        for (const incident of incidents) {
          const sent = pages.filter((p) => `${p.time}|${p.message.trim()}` === incident.id);
          const units = new Set(
            sent.flatMap((p) => p.units).filter((unit) => !/monitorcode|persalarm/i.test(unit)),
          );
          expect(new Set(incident.units)).toEqual(units);
        }
      },
    ),
  );
});

test("the priority is the first code of the message, 1 the most urgent", () => {
  fc.assert(
    fc.property(
      fc.constantFrom("P 1", "P1", "A1", "P 2", "A2", "P 3", "B", "B1"),
      text(),
      (code, rest) => {
        const expected = code.endsWith("1") && code !== "B1" ? 1 : code.endsWith("2") ? 2 : 3;
        expect(priorityOf(`${code} ${rest}`)).toBe(expected);
      },
    ),
  );
});
