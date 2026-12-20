import { getPosition } from "suncalc";
import { MathUtils, Vector3 } from "three";

export function cityLight(date: Date) {
  // The instant and Utrecht's coordinates work in any viewer time zone.
  const { altitude, azimuth } = getPosition(date, 52.09112, 5.12248);
  const elevation = MathUtils.degToRad(altitude);
  const bearing = MathUtils.degToRad(azimuth);
  const horizontal = Math.cos(elevation);
  // East, north, up. Azimuth runs clockwise from north.
  const direction = new Vector3(
    horizontal * Math.sin(bearing),
    horizontal * Math.cos(bearing),
    Math.sin(elevation),
  );
  const daylight = MathUtils.smoothstep(altitude, -6, 8);
  const highSun = MathUtils.smoothstep(altitude, 0, 25);
  return {
    direction,
    direct: 2.65 * MathUtils.smoothstep(altitude, 0, 15),
    daylight,
    highSun,
    // Preserve some shade while the sun is low, even after civil twilight.
    aerialShade: 0.6 * (1 - daylight) + 0.14 * (1 - highSun),
  };
}
