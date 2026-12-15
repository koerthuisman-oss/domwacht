import { inRegion } from "#lib/region";
import type { RoadEvent, RoadEventKind } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";

// ndw publishes the dutch road network's situation as gzipped datex ii xml
const feeds = {
  // jams, closures and roadworks in effect now
  current: "https://opendata.ndw.nu/actueel_beeld.xml.gz",
  // broken-down vehicles and obstacles, the safety-related traffic information
  safety: "https://opendata.ndw.nu/veiligheidsgerelateerde_informatie_srti.xml.gz",
  // when bridges open for ships
  bridges: "https://opendata.ndw.nu/planningsfeed_brugopeningen.xml.gz",
};

/** bridge openings this far ahead are shown */
const bridgeLookahead = 30 * 60_000;

const labels: Record<RoadEventKind, string> = {
  file: "file",
  ongeval: "ongeval",
  obstakel: "obstakel op de weg",
  afsluiting: "afsluiting",
  werk: "werkzaamheden",
  brug: "brug open",
  overig: "verkeersmaatregel",
};

async function readFeed(url: string) {
  const response = await fetchOk(url);
  if (!response.body) {
    throw new Error(`${url} has no body`);
  }

  const xml = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(xml).text();
}

/** the text of the first `<prefix:tag>` in `xml` */
const tag = (xml: string, name: string) =>
  new RegExp(`<\\w+:${name}>([^<]*)</\\w+:${name}>`).exec(xml)?.[1]?.trim();

/** what kind of event a datex record is, from its type and the values in it */
function kindOf(type: string, record: string): RoadEventKind {
  if (type === "AbnormalTraffic") {
    return "file";
  }

  if (type === "Accident") {
    return "ongeval";
  }

  // a broken-down car, or a pijlwagen (the arrow board truck) at roadworks
  if (type.endsWith("Obstruction")) {
    return "obstakel";
  }

  if (tag(record, "generalNetworkManagementType") === "bridgeSwingInOperation") {
    return "brug";
  }

  const management = tag(record, "roadOrCarriagewayOrLaneManagementType");

  if (management === "roadClosed" || management === "carriagewayClosures") {
    return "afsluiting";
  }

  if (tag(record, "causeType") === "roadMaintenance" || type.endsWith("Works")) {
    return "werk";
  }

  return "overig";
}

/** where a record is: a point, or the first point of a line */
function placeOf(record: string) {
  const lat = tag(record, "latitude");
  const lon = tag(record, "longitude");

  if (lat && lon) {
    return { lon: Number(lon), lat: Number(lat) };
  }

  const [first, second] = tag(record, "posList")?.split(/\s+/) ?? [];
  return first && second ? { lon: Number(second), lat: Number(first) } : null;
}

function parseRecords(xml: string): Array<RoadEvent> {
  const records = xml.split(/<sit:situationRecord\b/).slice(1);

  return records.flatMap((record) => {
    const place = placeOf(record);
    if (!place || !inRegion(place.lon, place.lat)) {
      return [];
    }

    const type = /xsi:type="sit:(\w+)"/.exec(record)?.[1] ?? "";
    const id = /\bid="([^"]+)"/.exec(record)?.[1] ?? `${place.lon},${place.lat}`;
    const kind = kindOf(type, record);
    const start = tag(record, "overallStartTime");
    const end = tag(record, "overallEndTime");
    // a comment from the road authority says more than the type
    const comment = /<sit:comment>[\s\S]*?<com:value[^>]*>([^<]+)</.exec(record)?.[1]?.trim();

    return [
      {
        id,
        kind,
        description: comment ?? labels[kind],
        ...place,
        start: start ? Date.parse(start) : null,
        end: end ? Date.parse(end) : null,
      },
    ];
  });
}

const readRecords = async (url: string) => parseRecords(await readFeed(url));

/** what happens on the roads in the region now, and the bridges that open soon */
export async function loadRoadEvents() {
  const now = Date.now();
  const [current, safety, bridges] = await Promise.allSettled([
    readRecords(feeds.current),
    readRecords(feeds.safety),
    readRecords(feeds.bridges),
  ]);

  if (current.status === "rejected" && safety.status === "rejected") {
    throw new Error("ndw is unreachable");
  }

  const ongoing = [current, safety]
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .filter((event) => (event.start ?? 0) <= now && (event.end ?? Infinity) >= now);

  const openingSoon = (bridges.status === "fulfilled" ? bridges.value : []).filter(
    (event) =>
      event.kind === "brug" &&
      (event.end ?? 0) >= now &&
      (event.start ?? Infinity) <= now + bridgeLookahead,
  );

  // the same situation can be in more than one feed
  return [...new Map([...ongoing, ...openingSoon].map((event) => [event.id, event])).values()];
}
