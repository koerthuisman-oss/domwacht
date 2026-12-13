import type { Discipline, VehicleKind } from "#lib/types";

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
