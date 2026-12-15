// writes src/lib/places.gen.json: the train and tram stations, hospitals, fire stations, police
// stations and ambulance posts in the region, from openstreetmap. they are on the map at every
// zoom, the map's own points of interest only show up close in. rerun it now and then with
// `pnpm places`

import { writeFileSync } from "node:fs";
import { bounds } from "../src/lib/region.ts";

// overpass servers are often busy, so the next one is tried when one fails
const servers = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const [west, south, east, north] = bounds;
const box = `(${south},${west},${north},${east})`;
const query = `[out:json][timeout:90];(
  nwr["railway"="station"]${box};
  nwr["amenity"="hospital"]${box};
  nwr["amenity"="fire_station"]${box};
  nwr["amenity"="police"]${box};
  nwr["emergency"="ambulance_station"]${box};
);out center tags;`;

interface Element {
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function ask(server: string) {
  const response = await fetch(server, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "domwacht" },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(150_000),
  });
  const text = await response.text();

  if (!response.ok || !text.startsWith("{")) {
    throw new Error(`${server} answered ${response.status}`);
  }

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the overpass json format
  return (JSON.parse(text) as { elements: Array<Element> }).elements;
}

let elements: Array<Element> | undefined;

for (const server of servers) {
  try {
    // oxlint-disable-next-line no-await-in-loop -- one server at a time, until one answers
    elements = await ask(server);
    break;
  } catch (error) {
    console.info(String(error));
  }
}

if (!elements) {
  throw new Error("no overpass server answered");
}

/** what a place is, the way the map draws it */
function kindOf(tags: Record<string, string>) {
  if (tags["railway"] === "station") {
    return tags["station"] === "light_rail" ? "tram" : "station";
  }

  if (tags["emergency"] === "ambulance_station") {
    return "ambulance";
  }

  return tags["amenity"] === "fire_station" ? "fire" : (tags["amenity"] ?? "");
}

const round = (degrees: number) => Math.round(degrees * 1e5) / 1e5;

const places = elements.flatMap(({ lat, lon, center, tags = {} }) => {
  const place = center ?? (lat !== undefined && lon !== undefined ? { lat, lon } : undefined);
  const kind = kindOf(tags);

  return place && kind ? [[kind, tags["name"] ?? "", round(place.lon), round(place.lat)]] : [];
});

writeFileSync(new URL("../src/lib/places.gen.json", import.meta.url), JSON.stringify(places));
console.info(`wrote ${places.length} places`);
