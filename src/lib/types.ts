export type VehicleKind = "tram" | "metro" | "train" | "bus" | "ferry";

export interface LonLat {
  lon: number;
  lat: number;
}

/**
 * how a vehicle moves: from `from` at `departAt` to `to` at `arriveAt`, in ms, in a straight
 * line. the same place twice while it waits at a stop
 */
export interface VehiclePath {
  from: LonLat;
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
