// writes src/lib/traffic.gen.json: the detection loops on the motorways in the region, from the
// measurement site register of ndw, and the stretches of road between neighbouring loops. the
// traffic feed colors those stretches by the speeds the loops measure. the register changes when
// loops are added or moved, so rerun it now and then with `pnpm traffic`

import { writeFileSync } from "node:fs";
import { inRegion } from "../src/lib/region.ts";

const registerUrl = "https://opendata.ndw.nu/measurement_current.xml.gz";

// rijkswaterstaat names a loop by its road, carriageway and hectometre: "0021hrl0656ra" is on the
// a2, on the left main carriageway (hrl), at km 65.6. the right one (hrr) runs the way the
// kilometres count up, the left one the other way. ramps (vw…) and other roads have no such name
const namePattern = /^(\d{3})\d(hr[lr])(\d{4})\w*$/;

/** neighbouring loops further apart than this are on either side of a gap, not one stretch */
const maxGap = 2000;

interface Loop {
  id: string;
  road: string;
  carriageway: string;
  km: number;
  lon: number;
  lat: number;
}

const response = await fetch(registerUrl, { headers: { "user-agent": "domwacht" } });

if (!response.ok || !response.body) {
  throw new Error(`ndw answered ${response.status}`);
}

const loops: Array<Loop> = [];

/** reads the loop of one site record, if it is one on a motorway in the region */
function readRecord(record: string) {
  const id = /<measurementSiteRecord id="([^"]+)"/.exec(record)?.[1];
  const name = /<measurementSiteName>\s*<values>\s*<value[^>]*>([^<]*)</.exec(record)?.[1];
  const display =
    /<locationForDisplay>\s*<latitude>([\d.]+)<\/latitude>\s*<longitude>([\d.]+)</.exec(record);
  const [, road = "", carriageway = "", hectometre = ""] = namePattern.exec(name ?? "") ?? [];
  const lat = Number(display?.[1]);
  const lon = Number(display?.[2]);

  // the register also has stretches for travel times by the same names, which have no speed
  const isLoop = record.includes('<measurementSiteLocation xsi:type="Point"');

  if (id && road && display && isLoop && inRegion(lon, lat)) {
    loops.push({
      id,
      road: `A${Number(road)}`,
      carriageway,
      km: Number(hectometre) / 10,
      lon,
      lat,
    });
  }
}

// the register is over 400 MB as text, so it is read a record at a time
const end = "</measurementSiteRecord>";
let buffer = "";

const text = response.body
  .pipeThrough(new DecompressionStream("gzip"))
  .pipeThrough(new TextDecoderStream());

for await (const piece of text) {
  buffer += piece;
  let at = buffer.indexOf(end);

  while (at !== -1) {
    readRecord(buffer.slice(0, at));
    buffer = buffer.slice(at + end.length);
    at = buffer.indexOf(end);
  }
}

const round = (degrees: number) => Math.round(degrees * 1e5) / 1e5;

/** meters between two loops, flat: they are at most a few kilometres apart */
function gap(a: Loop, b: Loop) {
  const x = (a.lon - b.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  const y = (a.lat - b.lat) * 110_540;
  return Math.hypot(x, y);
}

const carriageways = Map.groupBy(loops, ({ road, carriageway }) => `${road} ${carriageway}`);

// [from loop, to loop, road], in the direction the traffic drives
const links: Array<[string, string, string]> = [];

for (const stretch of carriageways.values()) {
  const ordered = stretch.toSorted((a, b) => a.km - b.km);
  const driving = ordered[0]?.carriageway === "hrl" ? ordered.toReversed() : ordered;

  for (const [index, from] of driving.entries()) {
    const to = driving[index + 1];

    if (to && to.km !== from.km && gap(from, to) <= maxGap) {
      links.push([from.id, to.id, from.road]);
    }
  }
}

// only the loops that are on a stretch
const linked = new Set(links.flatMap(([from, to]) => [from, to]));
const sites = Object.fromEntries(
  loops.flatMap(({ id, lon, lat }) => (linked.has(id) ? [[id, [round(lon), round(lat)]]] : [])),
);

writeFileSync(
  new URL("../src/lib/traffic.gen.json", import.meta.url),
  JSON.stringify({ sites, links }),
);
console.info(`wrote ${Object.keys(sites).length} loops and ${links.length} stretches`);
