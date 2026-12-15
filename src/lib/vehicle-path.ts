import { distance } from "#lib/geo";
import type { LonLat, VehiclePath } from "#lib/types";

/** where a vehicle on `path` is at `time`, the same share along its route as of its time */
export function positionAt(
  { from, via, to, departAt, arriveAt }: VehiclePath,
  time: number,
): LonLat {
  if (arriveAt <= departAt) {
    return to;
  }

  const progress = Math.min(Math.max((time - departAt) / (arriveAt - departAt), 0), 1);
  const line = [from, ...via, to];
  const legs = line.slice(1).map((point, index) => distance(line[index] ?? point, point));
  let left = progress * legs.reduce((sum, leg) => sum + leg, 0);

  for (const [index, leg] of legs.entries()) {
    const start = line[index];
    const end = line[index + 1];

    if (start && end && (left <= leg || index === legs.length - 1)) {
      const share = leg === 0 ? 1 : Math.min(left / leg, 1);
      return {
        lon: start.lon + (end.lon - start.lon) * share,
        lat: start.lat + (end.lat - start.lat) * share,
      };
    }

    left -= leg;
  }

  return to;
}
