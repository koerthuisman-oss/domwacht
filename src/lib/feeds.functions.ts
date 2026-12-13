import { feedHub } from "#lib/feed-hub.server";
import type {
  Aircraft,
  AirQuality,
  Energy,
  Incident,
  NewsItem,
  Parking,
  PastIncident,
  RoadEvent,
  Snapshot,
  Train,
  Vehicle,
  WaterLevel,
  Weather,
  Webcam,
  WeatherWarning,
} from "#lib/types";
import { createServerFn } from "@tanstack/react-start";

// one server function per feed, so each can poll at the pace its source changes.
// the return types drop the stub types that durable object rpc adds to plain objects

export const fetchVehicles = createServerFn().handler((): Promise<Snapshot<Array<Vehicle>>> =>
  feedHub().vehicles(),
);

export const fetchTrains = createServerFn().handler((): Promise<Snapshot<Array<Train>>> =>
  feedHub().trains(),
);

export const fetchIncidents = createServerFn().handler((): Promise<Snapshot<Array<Incident>>> =>
  feedHub().incidents(),
);

export const fetchHistory = createServerFn().handler((): Promise<Snapshot<Array<PastIncident>>> =>
  feedHub().history(),
);

export const fetchNews = createServerFn().handler((): Promise<Snapshot<Array<NewsItem>>> =>
  feedHub().news(),
);

export const fetchAircraft = createServerFn().handler((): Promise<Snapshot<Array<Aircraft>>> =>
  feedHub().aircraft(),
);

// parked: ships
// export const fetchShips = createServerFn().handler((): Promise<Snapshot<Array<Ship>>> =>
//   feedHub().ships(),
// );

export const fetchWeather = createServerFn().handler((): Promise<Snapshot<Weather | null>> =>
  feedHub().weather(),
);

export const fetchWarnings = createServerFn().handler(
  (): Promise<Snapshot<Array<WeatherWarning>>> => feedHub().warnings(),
);

export const fetchRoads = createServerFn().handler((): Promise<Snapshot<Array<RoadEvent>>> =>
  feedHub().roads(),
);

export const fetchAirQuality = createServerFn().handler((): Promise<Snapshot<Array<AirQuality>>> =>
  feedHub().airQuality(),
);

export const fetchParking = createServerFn().handler((): Promise<Snapshot<Array<Parking>>> =>
  feedHub().parking(),
);

export const fetchWater = createServerFn().handler((): Promise<Snapshot<Array<WaterLevel>>> =>
  feedHub().water(),
);

export const fetchWebcams = createServerFn().handler((): Promise<Snapshot<Array<Webcam>>> =>
  feedHub().webcams(),
);

export const fetchEnergy = createServerFn().handler((): Promise<Snapshot<Energy>> =>
  feedHub().energy(),
);
