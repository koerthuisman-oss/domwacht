import { center } from "#lib/region";
import type { Aircraft } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// adsb.fi shares what volunteers' ads-b receivers hear, without a key, for non-commercial use at
// up to one request a second. adsb.lol allows 500 a day. the radius is in nautical miles
const radius = 30;

const adsbResponse = v.object({
  aircraft: v.array(
    v.object({
      hex: v.string(),
      flight: v.optional(v.string()),
      t: v.optional(v.string()),
      r: v.optional(v.string()),
      category: v.optional(v.string()),
      lat: v.optional(v.number()),
      lon: v.optional(v.number()),
      alt_baro: v.optional(v.union([v.number(), v.literal("ground")])),
      gs: v.optional(v.number()),
      track: v.optional(v.number()),
    }),
  ),
});

const callsignOf = (plane: { flight?: string | undefined; hex: string }) =>
  plane.flight?.replaceAll("@", "").trim() || plane.hex.toUpperCase();

/** the aircraft around the city. a trauma helicopter is one whose callsign starts with LIFE */
export async function loadAircraft(): Promise<Array<Aircraft>> {
  const [lon, lat] = center;
  const response = await fetchOk(
    `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${radius}`,
  );
  const { aircraft } = v.parse(adsbResponse, await response.json());

  return aircraft.flatMap((plane) =>
    // category c is for vehicles and obstacles on the ground, like airport cars
    plane.lat === undefined || plane.lon === undefined || plane.category?.startsWith("C")
      ? []
      : [
          {
            id: plane.hex,
            callsign: callsignOf(plane),
            type: plane.t ?? "",
            registration: plane.r ?? "",
            helicopter: plane.category === "A7",
            trauma: /^LIFE/i.test(callsignOf(plane)),
            lon: plane.lon,
            lat: plane.lat,
            altitude: plane.alt_baro === "ground" ? 0 : (plane.alt_baro ?? 0),
            speed: plane.gs ?? 0,
            heading: plane.track ?? 0,
          },
        ],
  );
}
