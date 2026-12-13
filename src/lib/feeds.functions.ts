import { feedHub } from "#lib/feed-hub.server";
import type { Aircraft, Incident, NewsItem, Snapshot, Vehicle, Weather } from "#lib/types";
import { createServerFn } from "@tanstack/react-start";

// one server function per feed, so each can poll at the pace its source changes.
// the return types drop the stub types that durable object rpc adds to plain objects

export const fetchVehicles = createServerFn().handler((): Promise<Snapshot<Array<Vehicle>>> =>
  feedHub().vehicles(),
);

export const fetchIncidents = createServerFn().handler((): Promise<Snapshot<Array<Incident>>> =>
  feedHub().incidents(),
);

export const fetchNews = createServerFn().handler((): Promise<Snapshot<Array<NewsItem>>> =>
  feedHub().news(),
);

export const fetchAircraft = createServerFn().handler((): Promise<Snapshot<Array<Aircraft>>> =>
  feedHub().aircraft(),
);

export const fetchWeather = createServerFn().handler((): Promise<Snapshot<Weather | null>> =>
  feedHub().weather(),
);
