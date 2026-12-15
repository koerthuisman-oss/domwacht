import type { Energy } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

const pricesResponse = v.object({
  Prices: v.array(v.object({ readingDate: v.string(), price: v.number() })),
});

const dutchDay = (time: number) =>
  new Date(time).toLocaleDateString("sv", { timeZone: "Europe/Amsterdam" });

const dutchHour = (time: number) =>
  Number(
    new Date(time).toLocaleString("en", {
      timeZone: "Europe/Amsterdam",
      hour: "numeric",
      hourCycle: "h23",
    }),
  );

/** the hourly prices of today, in dutch time. asks a day around now, which covers today in any season */
async function loadPrices() {
  const now = Date.now();
  const url = new URL("https://api.energyzero.nl/v1/energyprices");
  url.searchParams.set("fromDate", new Date(now - 26 * 3_600_000).toISOString());
  url.searchParams.set("tillDate", new Date(now + 26 * 3_600_000).toISOString());
  url.searchParams.set("interval", "4");
  url.searchParams.set("usageType", "1");
  url.searchParams.set("inclBtw", "true");

  const response = await fetchOk(url.href);
  return v
    .parse(pricesResponse, await response.json())
    .Prices.map(({ readingDate, price }) => ({ time: Date.parse(readingDate), price }))
    .filter(({ time }) => dutchDay(time) === dutchDay(now))
    .map(({ time, price }) => ({ hour: dutchHour(time), price }));
}

export async function loadEnergy(): Promise<Energy> {
  return { prices: await loadPrices() };
}
