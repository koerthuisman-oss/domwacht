import { railPath } from "#lib/ov.server";
import { center } from "#lib/region";
import type { Train } from "#lib/types";
import { env } from "cloudflare:workers";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// the virtual train api of ns, with a free key from apiportal.ns.nl. untested without a key,
// so the response is read loosely
const url = "https://gateway.apiportal.ns.nl/virtual-train-api/vehicle";
const radius = 35_000;

/**
 * how far ahead a train's path goes. a position is up to 40 seconds old when the next one
 * comes in (20 seconds on the server, 20 in the browser), so it glides a little longer
 */
const lookahead = 45_000;

const response = v.object({
  payload: v.object({
    treinen: v.array(
      v.looseObject({
        treinNummer: v.union([v.number(), v.string()]),
        ritId: v.optional(v.union([v.number(), v.string()])),
        type: v.optional(v.string()),
        lat: v.number(),
        lng: v.number(),
        snelheid: v.optional(v.number()),
        richting: v.optional(v.number()),
      }),
    ),
  }),
});

/** the trains around the city. empty without an ns key */
export async function loadTrains(): Promise<Array<Train>> {
  const key = env.NS_API_KEY;
  if (!key) {
    return [];
  }

  const [lon, lat] = center;
  const result = await fetch(`${url}?lat=${lat}&lng=${lon}&radius=${radius}&limit=300`, {
    headers: { "Ocp-Apim-Subscription-Key": key },
    signal: AbortSignal.timeout(8000),
  });

  if (!result.ok) {
    throw new Error(`ns answered ${result.status}`);
  }

  const now = Date.now();
  return v.parse(response, await result.json()).payload.treinen.map((train) => {
    const fix = { lon: train.lng, lat: train.lat };
    const speed = train.snelheid ?? 0;
    const heading = train.richting ?? 0;
    const { from, via, to } = railPath(fix, heading, (speed / 3.6) * (lookahead / 1000));

    return {
      id: String(train.ritId ?? train.treinNummer),
      number: String(train.treinNummer),
      type: train.type ?? "",
      lon: from.lon,
      lat: from.lat,
      speed,
      heading,
      path: { from, via, to, departAt: now, arriveAt: now + lookahead },
    };
  });
}
