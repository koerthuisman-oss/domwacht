import type { LonLat } from "#lib/types";

const earthRadius = 6_371_000;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** the distance between two places in meters */
export function distance(a: LonLat, b: LonLat) {
  const dLat = radians(b.lat - a.lat);
  const dLon = radians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLon / 2) ** 2;

  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

const degrees = (radiansValue: number) => (radiansValue * 180) / Math.PI;

/** the compass direction from `a` to `b`, in degrees from north */
export function bearing(a: LonLat, b: LonLat) {
  const dLon = radians(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(radians(b.lat));
  const x =
    Math.cos(radians(a.lat)) * Math.sin(radians(b.lat)) -
    Math.sin(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.cos(dLon);

  return (degrees(Math.atan2(y, x)) + 360) % 360;
}

/** the place `meters` from `from` in the direction `heading`, in degrees from north */
export function offset(from: LonLat, heading: number, meters: number): LonLat {
  const angle = radians(heading);
  const dLat = (meters * Math.cos(angle)) / earthRadius;
  const dLon = (meters * Math.sin(angle)) / (earthRadius * Math.cos(radians(from.lat)));

  return { lon: from.lon + degrees(dLon), lat: from.lat + degrees(dLat) };
}

/** how far apart two headings are, 0 to 180 degrees */
export function headingDifference(a: number, b: number) {
  // % keeps the sign of a - b, so the turn is brought into [0, 360) first
  const turn = (((a - b) % 360) + 360) % 360;
  return Math.min(turn, 360 - turn);
}
