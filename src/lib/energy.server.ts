import type { Energy } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// parked: wind. import { env } from "cloudflare:workers";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

const pricesResponse = v.object({
  Prices: v.array(v.object({ readingDate: v.string(), price: v.number() })),
});

// parked: wind
// const nedResponse = v.object({
//   "hydra:member": v.array(v.object({ percentage: v.number() })),
// });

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

// parked: wind
// /** the share of one ned production type in the national mix right now */
// async function loadShare(key: string, type: number) {
//   const url = new URL("https://api.ned.nl/v1/utilizations");
//   url.searchParams.set("point", "0");
//   url.searchParams.set("type", String(type));
//   url.searchParams.set("granularity", "4");
//   url.searchParams.set("granularitytimezone", "1");
//   url.searchParams.set("classification", "2");
//   url.searchParams.set("activity", "1");
//   url.searchParams.set("order[validfrom]", "desc");
//   url.searchParams.set("itemsPerPage", "1");
//
//   const response = await fetch(url, {
//     headers: { "X-AUTH-TOKEN": key, accept: "application/ld+json" },
//     signal: AbortSignal.timeout(8000),
//   });
//   if (!response.ok) {
//     throw new Error(`ned answered ${response.status}`);
//   }
//   const [latest] = v.parse(nedResponse, await response.json())["hydra:member"];
//   return latest?.percentage ?? 0;
// }

export async function loadEnergy(): Promise<Energy> {
  // parked: wind. the share of sun and wind came from ned, with an NED_API_KEY:
  // const key = env.NED_API_KEY;
  // const renewables = key
  //   ? await Promise.all([loadShare(key, 2), loadShare(key, 1), loadShare(key, 17)])
  //       .then(([solar, land, sea]) => ({ solar, wind: land + sea }))
  //       .catch(() => null)
  //   : null;
  return { prices: await loadPrices(), renewables: null };
}
