import { fetchChanged } from "#lib/upstream.server";
import trafficJson from "./traffic.gen.json";

// ndw publishes the speed every detection loop in the country measured in the last minute, once
// a minute. traffic.gen.json (made by `pnpm traffic`) has the loops on the motorways in the region
const url = "https://opendata.ndw.nu/trafficspeed.xml.gz";

const loops = new Set(Object.keys(trafficJson.sites));

const end = "</siteMeasurements>";
// a lane's speed comes with how many vehicles it is the mean of: in the speed itself as
// numberOfInputValuesUsed, or, at rijkswaterstaat's loops, as a flow just before it
const valuePattern =
  /<vehicleFlowRate>(\d+)<|<averageVehicleSpeed(?:[^>]*numberOfInputValuesUsed="(\d+)")?[^>]*>\s*<speed>(-?\d+)</g;

/** the speed at one loop: the lanes' speeds weighted by how many vehicles each measured */
function speedOf(measurements: string) {
  let vehicles = 0;
  let sum = 0;
  let flow = 0;

  for (const [, flowRate, count, speed] of measurements.matchAll(valuePattern)) {
    if (flowRate !== undefined) {
      flow = Number(flowRate);
      continue;
    }

    const weight = count === undefined ? flow : Number(count);

    // -1 is a lane without a measurement
    if (Number(speed) >= 0) {
      vehicles += weight;
      sum += weight * Number(speed);
    }
  }

  return vehicles > 0 ? Math.round(sum / vehicles) : undefined;
}

/**
 * reads the measurements of `ids` from the whole ones in `text` into `speeds`, and returns the
 * rest, which the next piece of the file completes
 */
export function readMeasurements(text: string, ids: Set<string>, speeds: Record<string, number>) {
  let start = 0;
  let at = text.indexOf(end);

  while (at !== -1) {
    const measurements = text.slice(start, at);
    const id = /<measurementSiteReference id="([^"]+)"/.exec(measurements)?.[1];
    const speed = id && ids.has(id) ? speedOf(measurements) : undefined;

    if (id && speed !== undefined) {
      speeds[id] = speed;
    }

    start = at + end.length;
    at = text.indexOf(end, start);
  }

  return text.slice(start);
}

let latest: { etag: string; speeds: Record<string, number> } | undefined;

/**
 * the speed at each loop in the region, in km/h. the file is about 50 MB as text, more than a
 * durable object can hold as a string, so it is read a piece at a time
 */
export async function loadTraffic(): Promise<Record<string, number>> {
  const response = await fetchChanged(url, latest?.etag);

  if (!response) {
    return latest?.speeds ?? {};
  }

  if (!response.body) {
    throw new Error(`${url} has no body`);
  }

  const text = response.body
    .pipeThrough(new DecompressionStream("gzip"))
    .pipeThrough(new TextDecoderStream());

  const speeds: Record<string, number> = {};
  let rest = "";

  for await (const piece of text) {
    rest = readMeasurements(rest + piece, loops, speeds);
  }

  const etag = response.headers.get("etag");

  if (etag) {
    latest = { etag, speeds };
  }

  return speeds;
}
