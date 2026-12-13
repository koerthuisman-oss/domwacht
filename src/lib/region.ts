/** utrecht centraal, as longitude, latitude */
export const center: [number, number] = [5.11, 52.09];

/** the province of utrecht, as west, south, east, north */
export const bounds = [4.79, 51.85, 5.63, 52.31] as const;

/** whether a place is in the region, or within `margin` degrees of it */
export function inRegion(lon: number, lat: number, margin = 0) {
  const [west, south, east, north] = bounds;
  return (
    lon >= west - margin && lon <= east + margin && lat >= south - margin && lat <= north + margin
  );
}
