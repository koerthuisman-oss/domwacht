import type { Address, Place } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// pdok locatieserver, the geocoder of the dutch government. free and without a key
const searchUrl = "https://api.pdok.nl/bzk/locatieserver/search/v3_1/free";

const pointPattern = /^POINT\(([\d.]+) ([\d.]+)\)$/;

const pdokResponse = v.object({
  response: v.object({
    docs: v.array(
      v.object({
        weergavenaam: v.string(),
        woonplaatsnaam: v.string(),
        straatnaam: v.optional(v.string()),
        centroide_ll: v.pipe(v.string(), v.regex(pointPattern)),
      }),
    ),
  }),
});

type PdokDoc = v.InferOutput<typeof pdokResponse>["response"]["docs"][number];

async function search(text: string, type: "weg" | "woonplaats") {
  const url = new URL(searchUrl);
  url.searchParams.set("q", text);
  url.searchParams.append("fq", `type:${type}`);
  url.searchParams.append("fq", "provincienaam:Utrecht");
  url.searchParams.set("fl", "weergavenaam,woonplaatsnaam,straatnaam,centroide_ll");
  url.searchParams.set("rows", "10");

  const response = await fetchOk(url.href);
  return v.parse(pdokResponse, await response.json()).response.docs;
}

function toPlace(doc: PdokDoc, precision: Place["precision"]): Place {
  const [, lon = "0", lat = "0"] = pointPattern.exec(doc.centroide_ll) ?? [];
  return { name: doc.weergavenaam, lon: Number(lon), lat: Number(lat), precision };
}

/** whether `name` is in `text` as whole words */
function mentions(text: string, name: string) {
  const escaped = name.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  return new RegExp(String.raw`(^|[\s,])${escaped}($|[\s,])`, "i").test(text);
}

/**
 * where a p2000 message happens. pdok matches loosely, so a street only counts when the message
 * names both it and its town, and a town only when the message names it
 */
async function locate(text: string): Promise<Place | null> {
  const [streets, towns] = await Promise.all([search(text, "weg"), search(text, "woonplaats")]);

  const street = streets.find(
    (doc) =>
      doc.straatnaam &&
      // a street named after its town is the town, as far as the message says
      doc.straatnaam !== doc.woonplaatsnaam &&
      mentions(text, doc.straatnaam) &&
      mentions(text, doc.woonplaatsnaam),
  );

  if (street) {
    return toPlace(street, "street");
  }

  // the longest name wins, so "De Meern" beats a town that is also a word in it
  const town = towns
    .filter((doc) => mentions(text, doc.woonplaatsnaam))
    .toSorted((a, b) => b.woonplaatsnaam.length - a.woonplaatsnaam.length)[0];

  return town ? toPlace(town, "town") : null;
}

// the same messages come back every poll, and places don't move
const places = new Map<string, Place | null>();
const maxPlaces = 2000;

export async function geocode(text: string) {
  const known = places.get(text);

  if (known !== undefined) {
    return known;
  }

  const place = await locate(text);

  if (places.size >= maxPlaces) {
    places.clear();
  }

  places.set(text, place);
  return place;
}

const addressKinds = ["adres", "weg", "woonplaats"] as const;

const addressResponse = v.object({
  response: v.object({
    docs: v.array(
      v.object({
        id: v.string(),
        type: v.picklist(addressKinds),
        weergavenaam: v.string(),
        centroide_ll: v.pipe(v.string(), v.regex(pointPattern)),
      }),
    ),
  }),
});

/** the most results the search shows, the list has to fit above the map on a phone */
export const maxAddresses = 6;

/** pdok's answer as search results, each name once: a street can come back once per postcode */
export function readAddresses(json: unknown): Array<Address> {
  const seen = new Set<string>();
  const addresses: Array<Address> = [];

  for (const doc of v.parse(addressResponse, json).response.docs) {
    if (seen.has(doc.weergavenaam) || addresses.length === maxAddresses) {
      continue;
    }

    seen.add(doc.weergavenaam);
    const [, lon = "0", lat = "0"] = pointPattern.exec(doc.centroide_ll) ?? [];
    addresses.push({
      id: doc.id,
      name: doc.weergavenaam,
      kind: doc.type,
      lon: Number(lon),
      lat: Number(lat),
    });
  }

  return addresses;
}

/** addresses, streets and towns in the province that match what someone typed */
export async function searchAddresses(text: string) {
  const url = new URL(searchUrl);
  url.searchParams.set("q", text);
  url.searchParams.append("fq", `type:(${addressKinds.join(" OR ")})`);
  url.searchParams.append("fq", "provincienaam:Utrecht");
  url.searchParams.set("fl", "id,type,weergavenaam,centroide_ll");

  // a number is a house number or a postcode: then the address beats the street it is on
  if (/\d/.test(text)) {
    url.searchParams.set("bq", "type:adres^3");
  }

  // a few more than shown, some are the same street in another postcode
  url.searchParams.set("rows", String(maxAddresses * 2));

  const response = await fetchOk(url.href, 4000);
  return readAddresses(await response.json());
}
