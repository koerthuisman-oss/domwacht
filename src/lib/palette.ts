import type { Discipline, RoadEventKind, VehicleKind } from "#lib/types";

// shared by the map layers and the legends, so a dot on the map matches its label

export const vehicleColors = {
  bus: "#2ef2e0",
  tram: "#e879f9",
  metro: "#a78bfa",
  train: "#ffb02e",
  ferry: "#7dff7a",
} satisfies Record<VehicleKind, string>;

export const disciplineColors = {
  ambulance: "#facc15",
  brandweer: "#ff3b5c",
  politie: "#3b82f6",
  knrm: "#fb923c",
  other: "#94a3b8",
} satisfies Record<Discipline, string>;

export const aircraftColor = "#c4f542";

/** a vehicle this many seconds late counts as late, as in dutch punctuality figures */
export const lateAfter = 180;

export const traumaColor = "#ff3b5c";
export const trainColor = "#ffb02e";
export const waterColor = "#5aa9ff";

export const roadColors = {
  ongeval: "#ff3b5c",
  obstakel: "#ff9e80",
  file: "#ffb02e",
  afsluiting: "#ff7a45",
  brug: "#5aa9ff",
  werk: "#d9c25a",
  overig: "#6a9c98",
} satisfies Record<RoadEventKind, string>;

/** the official colors of the luchtmeetnet index, 1 good to 11 very bad */
export function airQualityColor(index: number) {
  if (index <= 3) {
    return "#4fc3f7";
  }

  if (index <= 6) {
    return "#ffd54f";
  }

  if (index <= 8) {
    return "#ff9800";
  }

  if (index <= 10) {
    return "#f44336";
  }

  return "#a020f0";
}

/**
 * the speed on a motorway in km/h, as the route planners show it: green when it flows, amber
 * when it is slow, red in a jam and dark red when it stands still
 */
export function trafficColor(speed: number) {
  if (speed < 20) {
    return "#a3122e";
  }

  if (speed < 50) {
    return "#ff3b5c";
  }

  if (speed < 80) {
    return "#ffb02e";
  }

  return "#3ddc84";
}

/** green with room to spare, amber when filling up, red when (almost) full */
export function occupancyColor(free: number, capacity: number) {
  const share = capacity > 0 ? free / capacity : 0;

  if (share < 0.1) {
    return "#ff3b5c";
  }

  if (share < 0.3) {
    return "#ffb02e";
  }

  return "#7dff7a";
}
