// writes what the realtime feeds leave out, from the static dutch gtfs feed:
// - src/lib/ov-routes.gen.json: the line number, vehicle type and operator of each route id
// - src/lib/ov-stops.gen.json: where each stop in the region is, to place buses without gps
// - src/lib/ov-shapes.gen.json: the road each route takes in the region, so those buses follow it
// rerun it now and then with `pnpm gtfs`, as operators change their lines and stops

import { execFileSync, spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { inRegion } from "../src/lib/region.ts";
import { simplify } from "./simplify.ts";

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

// shapes.txt is 300 MB and trips.txt 70 MB, too much to hold as one string, so they stream

/** calls `onRow` for every row of a file in the zip, with a function to read a field by name */
async function streamTable(file: string, onRow: (field: (column: string) => string) => void) {
  const unzip = spawn("unzip", ["-p", zipPath, file]);
  let header: Array<string> | undefined;

  for await (const line of createInterface({ input: unzip.stdout })) {
    const [cells = []] = parseCsv(line);

    if (!header) {
      header = cells;
      continue;
    }

    const columns = header;
    onRow((column) => cells[columns.indexOf(column)] ?? "");
  }
}

// the shapes that pass through the region, as they come by in shapes.txt
const shapes = new Map<string, Array<[number, number]>>();
let shapeId = "";
let points: Array<[number, number]> = [];

const keepShape = () => {
  if (points.some(([lon, lat]) => inRegion(lon, lat))) {
    shapes.set(shapeId, points);
  }
};

await streamTable("shapes.txt", (cell) => {
  if (cell("shape_id") !== shapeId) {
    keepShape();
    shapeId = cell("shape_id");
    points = [];
  }

  points.push([Number(cell("shape_pt_lon")), Number(cell("shape_pt_lat"))]);
});

keepShape();

// a route goes one way or the other, and most of its trips in a direction share one shape
const shapeCounts = new Map<string, Map<string, number>>();

await streamTable("trips.txt", (cell) => {
  const shape = cell("shape_id");

  if (!shapes.has(shape)) {
    return;
  }

  const key = `${cell("route_id")}:${cell("direction_id")}`;
  const counts = shapeCounts.get(key) ?? new Map<string, number>();
  counts.set(shape, (counts.get(shape) ?? 0) + 1);
  shapeCounts.set(key, counts);
});

const routeShapes = new Map<string, Array<[number, number]>>();

for (const [key, counts] of shapeCounts) {
  const [common] = [...counts].toSorted((a, b) => b[1] - a[1]);
  const shape = common && shapes.get(common[0]);

  if (shape) {
    // only the part in the region matters, with a margin for vehicles just outside it
    const nearby = shape.filter(([lon, lat]) => inRegion(lon, lat, 0.03));
    routeShapes.set(
      key,
      simplify(nearby, 0.00005).map(([lon, lat]) => [round(lon), round(lat)]),
    );
  }
}

writeFileSync(
  new URL("ov-shapes.gen.json", outDirectory),
  JSON.stringify(Object.fromEntries(routeShapes)),
);
console.info(`wrote ${routeShapes.size} route shapes`);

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
