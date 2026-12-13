export type VehicleKind = "tram" | "metro" | "train" | "bus" | "ferry";

export interface LonLat {
  lon: number;
  lat: number;
}

/**
 * how a vehicle moves: from `from` at `departAt` to `to` at `arriveAt`, in ms, past the `via`
 * points of its route at an even speed. the same place twice while it waits at a stop
 */
export interface VehiclePath {
  from: LonLat;
  via: Array<LonLat>;
  to: LonLat;
  departAt: number;
  arriveAt: number;
}

export interface Vehicle {
  id: string;
  line: string;
  kind: VehicleKind;
  operator: string;
  path: VehiclePath;
  /** seconds behind schedule, negative when early, `null` when unknown */
  delay: number | null;
  /** `true` when it sends no gps, and its place comes from its stop times and delays */
  estimated: boolean;
}

export type Discipline = "ambulance" | "brandweer" | "politie" | "knrm" | "other";

export interface Place {
  name: string;
  lon: number;
  lat: number;
  /** a street is precise, a town is only roughly where it happens */
  precision: "street" | "town";
}

export interface Incident {
  id: string;
  /** when the page went out, in ms since the epoch */
  time: number;
  discipline: Discipline;
  /** 1 is the most urgent. `null` when the message has none */
  priority: 1 | 2 | 3 | null;
  message: string;
  units: Array<string>;
  place: Place | null;
}

export interface NewsItem {
  id: string;
  source: string;
  title: string;
  url: string;
  time: number;
}

export interface Aircraft {
  id: string;
  callsign: string;
  type: string;
  registration: string;
  /** ads-b category a7, rotorcraft */
  helicopter: boolean;
  /** a trauma helicopter (lifeliner), by its callsign */
  trauma: boolean;
  lon: number;
  lat: number;
  /** in feet, 0 on the ground */
  altitude: number;
  /** in knots */
  speed: number;
  /** in degrees from north */
  heading: number;
}

export interface Weather {
  station: string;
  description: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windBeaufort: number;
  windDirection: string;
  /** mm in the last hour */
  rain: number;
  forecast: string;
}

export interface Snapshot<T> {
  data: T;
  /** when `data` came from the upstream, in ms. 0 when it never did */
  updatedAt: number;
  /** whether the last refresh failed. `data` is then from the last one that worked */
  failing: boolean;
}

export type RoadEventKind =
  | "file"
  | "ongeval"
  | "obstakel"
  | "afsluiting"
  | "werk"
  | "brug"
  | "overig";

/** something on the roads, from ndw */
export interface RoadEvent {
  id: string;
  kind: RoadEventKind;
  description: string;
  lon: number;
  lat: number;
  /** in ms, `null` when open-ended */
  start: number | null;
  end: number | null;
}

/** a luchtmeetnet station. `index` is the lki, 1 (good) to 11 (very bad) */
export interface AirQuality {
  id: string;
  name: string;
  lon: number;
  lat: number;
  index: number;
  measuredAt: number;
}

export interface Parking {
  id: string;
  name: string;
  kind: "fiets" | "auto";
  lon: number;
  lat: number;
  capacity: number;
  free: number;
}

/** water level of a rijkswaterstaat station, in cm above nap */
export interface WaterLevel {
  id: string;
  name: string;
  lon: number;
  lat: number;
  level: number;
  measuredAt: number;
}

/** a live webcam from windy. `image` is its latest still, its url runs out after 10 minutes */
export interface Webcam {
  id: string;
  title: string;
  lon: number;
  lat: number;
  image: string;
  width: number;
  height: number;
  /** its page on windy, every image links there */
  url: string;
  updatedAt: number;
}

/** a meteoalarm warning, which carries the knmi codes */
export interface WeatherWarning {
  id: string;
  area: string;
  level: "geel" | "oranje" | "rood";
  event: string;
  start: number;
  end: number;
}

export interface Energy {
  /** the price per kwh in euro, incl. tax, per hour of today */
  prices: Array<{ hour: number; price: number }>;
  /** the share of sun and wind right now, from 0 to 1. `null` without an ned key */
  renewables: { solar: number; wind: number } | null;
}

export interface Train {
  id: string;
  number: string;
  type: string;
  lon: number;
  lat: number;
  /** km/h */
  speed: number;
  heading: number;
  /** where it will be: on along its track at its speed, until the next position comes in */
  path: VehiclePath;
}

export interface Ship {
  id: string;
  name: string;
  lon: number;
  lat: number;
  /** knots */
  speed: number;
  heading: number;
  seenAt: number;
}

/** a p2000 page from the archive, for the heatmap and the day chart */
export interface PastIncident {
  id: string;
  time: number;
  discipline: Discipline;
  priority: number;
  lon: number;
  lat: number;
}
