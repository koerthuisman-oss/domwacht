// writes what the realtime feeds leave out, from the static dutch gtfs feed:
// - src/lib/ov-routes.gen.json: the line number, vehicle type and operator of each route id
// - src/lib/ov-stops.gen.json: where each stop in the region is, to place buses without gps
// rerun it now and then with `pnpm gtfs`, as operators change their lines and stops

import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inRegion } from "../src/lib/region.ts";

const feedUrl = "https://gtfs.ovapi.nl/nl/gtfs-nl.zip";
const zipPath = join(tmpdir(), "gtfs-nl.zip");
const outDirectory = new URL("../src/lib/", import.meta.url);

// the zip is about 235 MB, so a previous download is reused
if (!existsSync(zipPath)) {
  console.info(`downloading ${feedUrl}`);
  const response = await fetch(feedUrl);
  if (!response.ok) {
    throw new Error(`gtfs download failed: ${response.status}`);
  }
  writeFileSync(zipPath, new Uint8Array(await response.arrayBuffer()));
}

/** the rows of a file in the zip, with a function to read a field of a row by column name */
function readTable(file: string) {
  // stops.txt is about 6 MB, more than the default buffer
  const csv = execFileSync("unzip", ["-p", zipPath, file], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  const [header = [], ...rows] = parseCsv(csv);
  const field = (row: Array<string>, column: string) => row[header.indexOf(column)] ?? "";
  return { rows, field };
}

const agencies = readTable("agency.txt");
const operatorNames = new Map(
  agencies.rows.map((row) => [
    agencies.field(row, "agency_id"),
    agencies.field(row, "agency_name"),
  ]),
);

const { rows, field } = readTable("routes.txt");
const routes = new Map<string, [string, number, string]>();
for (const row of rows) {
  const routeId = field(row, "route_id");
  const agencyId = field(row, "agency_id");
  if (routeId) {
    routes.set(routeId, [
      field(row, "route_short_name"),
      Number(field(row, "route_type")),
      operatorNames.get(agencyId) ?? agencyId,
    ]);
  }
}

writeFileSync(
  new URL("ov-routes.gen.json", outDirectory),
  JSON.stringify(Object.fromEntries(routes)),
);
console.info(`wrote ${routes.size} routes`);

const stopTable = readTable("stops.txt");
const stops = new Map<string, [number, number]>();
for (const row of stopTable.rows) {
  const lon = Number(stopTable.field(row, "stop_lon"));
  const lat = Number(stopTable.field(row, "stop_lat"));
  if (inRegion(lon, lat)) {
    // five decimals is about a meter
    stops.set(stopTable.field(row, "stop_id"), [round(lon), round(lat)]);
  }
}

writeFileSync(
  new URL("ov-stops.gen.json", outDirectory),
  JSON.stringify(Object.fromEntries(stops)),
);
console.info(`wrote ${stops.size} stops`);

function round(degrees: number) {
  return Math.round(degrees * 1e5) / 1e5;
}

/** rows of cells. handles quoted cells with commas, newlines and `""` escapes */
function parseCsv(text: string) {
  const table: Array<Array<string>> = [];
  let row: Array<string> = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < text.length; index++) {
    const char = text[index];

    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      table.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell || row.length > 0) {
    table.push([...row, cell]);
  }
  return table;
}
