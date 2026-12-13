import type { LonLat, VehiclePath } from "#lib/types";

/** where a vehicle on `path` is at `time` */
export function positionAt({ from, to, departAt, arriveAt }: VehiclePath, time: number): LonLat {
  if (arriveAt <= departAt) {
    return to;
  }

  const progress = Math.min(Math.max((time - departAt) / (arriveAt - departAt), 0), 1);
  return {
    lon: from.lon + (to.lon - from.lon) * progress,
    lat: from.lat + (to.lat - from.lat) * progress,
  };
}
