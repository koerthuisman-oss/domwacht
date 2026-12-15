// writes src/lib/province.gen.json: the border of the province of utrecht, from the kadaster's
// administrative boundaries on pdok. the map outlines it and dims everything outside it.
// borders rarely change, rerun it with `pnpm province` when they do

import { writeFileSync } from "node:fs";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";
import { simplify } from "./simplify.ts";

const url =
  "https://api.pdok.nl/kadaster/bestuurlijkegebieden/ogc/v1/collections/provinciegebied/items" +
  "?f=json&limit=20&crs=http://www.opengis.net/def/crs/OGC/1.3/CRS84";

const collection = v.object({
  features: v.array(
    v.object({
      properties: v.object({ naam: v.string() }),
      geometry: v.object({
        type: v.literal("MultiPolygon"),
        coordinates: v.array(v.array(v.array(v.tuple([v.number(), v.number()])))),
      }),
    }),
  ),
});

const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });

if (!response.ok) {
  throw new Error(`pdok answered ${response.status}`);
}

const { features } = v.parse(collection, await response.json());
const utrecht = features.find((feature) => feature.properties.naam === "Utrecht");

if (!utrecht) {
  throw new Error("pdok has no province named Utrecht");
}

const round = (degrees: number) => Math.round(degrees * 1e5) / 1e5;

// the outer ring of each part. 0.0001 degrees is about 10 meters, plenty for an outline
const rings = utrecht.geometry.coordinates.flatMap(([outer]) =>
  outer
    ? [simplify(outer, 0.0001).map(([lon, lat]): [number, number] => [round(lon), round(lat)])]
    : [],
);

writeFileSync(new URL("../src/lib/province.gen.json", import.meta.url), JSON.stringify(rings));
console.info(`wrote ${rings.length} rings, ${rings.flat().length} points`);
