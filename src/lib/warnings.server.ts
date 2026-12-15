import type { WeatherWarning } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";

// meteoalarm republishes the knmi warnings as an atom feed. knmi's own rss stopped updating
const feedUrl = "https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-netherlands";
/** the feed fails now and then, about one in three requests in testing, and works on a retry */
const attempts = 3;

const levels = new Map<string, WeatherWarning["level"]>([
  ["Moderate", "geel"],
  ["Severe", "oranje"],
  ["Extreme", "rood"],
]);

const field = (entry: string, tag: string) =>
  new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`).exec(entry)?.[1]?.trim() ?? "";

/** the warnings in effect now or later, in all of the netherlands */
async function readFeed() {
  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      // oxlint-disable-next-line no-await-in-loop -- each attempt waits for the one before it
      return await (await fetchOk(feedUrl)).text();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

export async function loadWarnings(): Promise<Array<WeatherWarning>> {
  const entries = (await readFeed()).split("<entry>").slice(1);
  const now = Date.now();

  return entries.flatMap((entry) => {
    const level = levels.get(field(entry, "cap:severity"));
    const end = Date.parse(field(entry, "cap:expires"));

    if (!level || end < now) {
      return [];
    }

    return [
      {
        id: field(entry, "id"),
        area: field(entry, "cap:areaDesc"),
        level,
        event: field(entry, "cap:event"),
        start: Date.parse(field(entry, "cap:onset")),
        end,
      },
    ];
  });
}
