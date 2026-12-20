import type { LonLat } from "#lib/types";

/**
 * google's own link to the panorama nearest a point, looking the way the map does. it needs no
 * key, unlike showing the panorama in the page, and falls back to the map where there is none
 */
export function streetViewUrl({ lon, lat, bearing }: LonLat & { bearing: number }) {
  const url = new URL("https://www.google.com/maps/@");
  url.searchParams.set("api", "1");
  url.searchParams.set("map_action", "pano");
  url.searchParams.set("viewpoint", `${lat.toFixed(6)},${lon.toFixed(6)}`);
  // the map turns past 180 and below -180, google wants a compass heading
  url.searchParams.set("heading", String(Math.round(((bearing % 360) + 360) % 360) % 360));
  return url.toString();
}
