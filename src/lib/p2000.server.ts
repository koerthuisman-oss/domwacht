import { geocode } from "#lib/geocode.server";
import type { Discipline, Incident } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";

// p2000 is the pager network of the dutch emergency services. p2000-online.net decodes it and
// lists the last pages of veiligheidsregio utrecht as a plain table
const sourceUrl = "https://www.p2000-online.net/p2000.py?utrecht=1&aantal=60";

// a page is a row with the time, discipline, region and message, followed by a row for each
// pager (capcode) it went to
const pagePattern =
  /<td class="DT">([^<]+)<\/td><td class="\w+">([^<]+)<\/td><td class="Regio">[^<]*<\/td><td class="Mdx?">([^<]*)<\/td>([\s\S]*?)(?=<td class="DT">|<\/table>)/g;
const unitPattern = /<td class="Oms\w+">\d+ ([^<]+)<\/td>/g;
const timePattern = /^(\d\d)-(\d\d)-(\d{4}) (\d\d:\d\d:\d\d)$/;

const disciplines = new Map<string, Discipline>([
  ["Ambulance", "ambulance"],
  ["Brandweer", "brandweer"],
  ["Politie", "politie"],
  ["KNRM", "knrm"],
]);

/** "P 1" for the fire brigade, "A1", "A2" and "B" for ambulances */
export function priorityOf(message: string): Incident["priority"] {
  const urgency = /^(?:P\s?([123])|A([12])|B\d?)\b/.exec(message);
  if (!urgency) {
    return null;
  }

  if (urgency[1] === "1" || urgency[2] === "1") {
    return 1;
  }

  if (urgency[1] === "2" || urgency[2] === "2") {
    return 2;
  }

  return 3;
}

/** the message without its codes, which leaves what happens and where */
function placeText(message: string) {
  return message
    .replace(/^(?:P\s?\d|[AB]\d?)\s+/, "")
    .replaceAll(/\b[A-Z]{2,4}-\d+\b/g, "")
    .replaceAll(/\([^)]*\)/g, "")
    .replaceAll(/\b\d{4,}\b/g, "")
    .replaceAll("~", "")
    .replaceAll(/\s+/g, " ")
    .trim();
}

/** how far amsterdam is ahead of utc at `time`, one or two hours */
function amsterdamOffset(time: number) {
  const amsterdam = new Date(time).toLocaleString("sv", { timeZone: "Europe/Amsterdam" });
  return Date.parse(`${amsterdam.replace(" ", "T")}Z`) - time;
}

/** "13-12-2026 01:59:37" in dutch time, in ms since the epoch */
export function parseDutchTime(text: string) {
  const [, day, month, year, time] = timePattern.exec(text) ?? [];
  const asUtc = Date.parse(`${year}-${month}-${day}T${time}Z`);

  // the offset at the guess, not at `asUtc`: in the hour before the clocks change those two
  // are on either side of the change
  const guess = asUtc - amsterdamOffset(asUtc);
  return asUtc - amsterdamOffset(guess);
}

const decodeEntities = (text: string) =>
  text.replaceAll("&amp;", "&").replaceAll("&lt;", "<").replaceAll("&gt;", ">");

export function parsePages(html: string) {
  const incidents = new Map<string, Incident>();

  for (const [, time = "", discipline = "", rawMessage = "", rest = ""] of html.matchAll(
    pagePattern,
  )) {
    const message = decodeEntities(rawMessage.trim());
    const id = `${time}|${message}`;

    // the pagers by their name, without the ones that only listen in
    const units = [...rest.matchAll(unitPattern)].flatMap(([, capcode = ""]) => {
      const unit = decodeEntities(capcode).replace(/^\w+ Utrecht - /, "");
      return /monitorcode|persalarm/i.test(unit) ? [] : [unit];
    });

    // the same page often goes out twice, to different pagers
    const existing = incidents.get(id);
    if (existing) {
      existing.units = [...new Set([...existing.units, ...units])];
      continue;
    }

    incidents.set(id, {
      id,
      time: parseDutchTime(time),
      discipline: disciplines.get(discipline) ?? "other",
      priority: priorityOf(message),
      message,
      units,
      place: null,
    });
  }

  return [...incidents.values()];
}

/** the latest pages to emergency services in the region, newest first */
export async function loadIncidents(): Promise<Array<Incident>> {
  const response = await fetchOk(sourceUrl);
  const incidents = parsePages(await response.text());

  await Promise.all(
    incidents.map(async (incident) => {
      incident.place = await geocode(placeText(incident.message)).catch(() => null);
    }),
  );

  return incidents;
}
