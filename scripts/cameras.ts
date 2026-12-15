// writes src/lib/cameras.gen.json: the street cameras of the city of utrecht, from its open
// camera register (cc-0). public order cameras and the cameras that count passers-by in the
// centre. the register names a dated layer, so when the city publishes a new one, update
// `layer` from https://data.overheid.nl/dataset/utrecht-oov-cameraregister-openbaar-20251125
// (or its successor) and rerun it with `pnpm cameras`

import { writeFileSync } from "node:fs";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

const layer = "KV_RUIMTE_OPENBAAR:GIR_OOV_CAMERAREGISTER_OPENBAAR_20251125";
const url =
  "https://geodata.utrecht.nl/geoserver/KV_RUIMTE_OPENBAAR/wfs?request=GetFeature" +
  `&typeName=${layer}&outputFormat=application/json&srsName=EPSG:4326`;

const collection = v.object({
  features: v.array(
    v.object({
      geometry: v.object({
        type: v.literal("Point"),
        coordinates: v.tuple([v.number(), v.number()]),
      }),
      properties: v.object({
        NAAM: v.string(),
        TIJDIGHEID_CAMERA: v.string(),
        DOEL_VAN_DE_CAMERA: v.string(),
      }),
    }),
  ),
});

const response = await fetch(url, {
  headers: { "user-agent": "domwacht" },
  signal: AbortSignal.timeout(60_000),
});

if (!response.ok) {
  throw new Error(`geodata.utrecht.nl answered ${response.status}`);
}

const { features } = v.parse(collection, await response.json());

const round = (degrees: number) => Math.round(degrees * 1e5) / 1e5;

// [kind, name, temporary, lon, lat]. "telling" counts passers-by, "toezicht" watches the street
const cameras = features.map(({ geometry, properties }) => [
  properties.DOEL_VAN_DE_CAMERA.startsWith("Passantentelling") ? "telling" : "toezicht",
  properties.NAAM,
  properties.TIJDIGHEID_CAMERA === "Tijdelijk" ? 1 : 0,
  round(geometry.coordinates[0]),
  round(geometry.coordinates[1]),
]);

writeFileSync(new URL("../src/lib/cameras.gen.json", import.meta.url), JSON.stringify(cameras));
console.info(`wrote ${cameras.length} cameras`);
