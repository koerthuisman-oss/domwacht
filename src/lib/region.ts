/** utrecht centraal, as longitude, latitude */
export const center: [number, number] = [5.11, 52.09];

/** the province of utrecht, as west, south, east, north */
export const bounds = [4.79, 51.85, 5.63, 52.31] as const;

export function inRegion(lon: number, lat: number) {
  const [west, south, east, north] = bounds;
  return lon >= west && lon <= east && lat >= south && lat <= north;
}
