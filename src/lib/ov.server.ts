import { inRegion } from "#lib/region";
import type { LonLat, Vehicle, VehicleKind, VehiclePath } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
import realtime from "gtfs-realtime-bindings";
import type { transit_realtime as gtfs } from "gtfs-realtime-bindings";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";
import routesJson from "./ov-routes.gen.json";
import stopsJson from "./ov-stops.gen.json";

const { FeedMessage } = realtime.transit_realtime;
const { ScheduleRelationship } = realtime.transit_realtime.TripUpdate.StopTimeUpdate;

// both made by `pnpm gtfs`

/** route id to line number, gtfs route type and operator */
const routes = v.parse(
  v.record(v.string(), v.tuple([v.string(), v.number(), v.string()])),
  routesJson,
);

/** stop id to where the stop is, for the stops in the region */
const stops = v.parse(v.record(v.string(), v.tuple([v.number(), v.number()])), stopsJson);

const kinds = new Map<number, VehicleKind>([
  [0, "tram"],
  [1, "metro"],
  [2, "train"],
  [3, "bus"],
  [4, "ferry"],
]);

/** a gps fix older than this is from a vehicle that stopped sending, so it's left out */
const maxGpsAge = 5 * 60_000;

interface StopTime {
  place: LonLat;
  arriveAt: number;
  departAt: number;
  delay: number | null;
}

/** the line number, kind and operator of a route */
function describeRoute(routeId: string | null | undefined) {
  const [line, type, operator] = routes[routeId ?? ""] ?? ["?", 3, "?"];
  return { line, kind: kinds.get(type) ?? "bus", operator };
}

async function readFeed(name: "vehiclePositions" | "tripUpdates") {
  const response = await fetchOk(`https://gtfs.ovapi.nl/nl/${name}.pb`);
  return FeedMessage.decode(new Uint8Array(await response.arrayBuffer()));
}

/** gtfs times are in seconds, as a number or a protobuf long */
function toMs(seconds: gtfs.IFeedHeader["timestamp"]) {
  return seconds === null || seconds === undefined ? null : Number(seconds) * 1000;
}

/** the stops of a trip in the region that it doesn't skip, with their expected times */
function stopTimes(update: gtfs.ITripUpdate) {
  return (update.stopTimeUpdate ?? []).flatMap((stop): Array<StopTime> => {
    const [lon, lat] = stops[stop.stopId ?? ""] ?? [];
    const arriveAt = toMs(stop.arrival?.time) ?? toMs(stop.departure?.time);
    const departAt = toMs(stop.departure?.time) ?? arriveAt;
    if (
      lon === undefined ||
      lat === undefined ||
      arriveAt === null ||
      departAt === null ||
      stop.scheduleRelationship === ScheduleRelationship.SKIPPED
    ) {
      return [];
    }

    return [
      {
        place: { lon, lat },
        arriveAt,
        departAt,
        delay: stop.arrival?.delay ?? stop.departure?.delay ?? null,
      },
    ];
  });
}

/**
 * the leg a trip is on at `now`: driving between two stops, or waiting at one. `undefined`
 * before it leaves its first stop in the region, and after its last
 */
function legAt(
  times: Array<StopTime>,
  now: number,
): { path: VehiclePath; next: StopTime } | undefined {
  for (const [index, stop] of times.entries()) {
    const previous = times[index - 1];

    if (now < stop.arriveAt) {
      if (!previous) {
        return undefined;
      }
      const path = {
        from: previous.place,
        to: stop.place,
        departAt: previous.departAt,
        arriveAt: stop.arriveAt,
      };
      return { path, next: stop };
    }

    if (now <= stop.departAt) {
      const path = {
        from: stop.place,
        to: stop.place,
        departAt: stop.arriveAt,
        arriveAt: stop.departAt,
      };
      return { path, next: stop };
    }
  }

  return undefined;
}

/**
 * every bus, tram and metro in the region. a vehicle with a recent gps fix drives from there to
 * its next stop. one without drives between the stops its times put it between, like the
 * departure boards do
 */
export async function loadVehicles(): Promise<Array<Vehicle>> {
  const [positions, updates] = await Promise.all([
    readFeed("vehiclePositions"),
    readFeed("tripUpdates"),
  ]);
  const now = Date.now();

  const fixes = new Map(
    positions.entity.flatMap((entity) => {
      const { position, timestamp, trip } = entity.vehicle ?? {};
      const seenAt = toMs(timestamp);
      if (!position || seenAt === null || now - seenAt > maxGpsAge) {
        return [];
      }
      const place = { lon: position.longitude, lat: position.latitude };
      return [[entity.id, { place, seenAt, routeId: trip?.routeId }]];
    }),
  );

  const vehicles = updates.entity.flatMap((entity): Array<Vehicle> => {
    const { tripUpdate } = entity;
    if (!tripUpdate) {
      return [];
    }

    const leg = legAt(stopTimes(tripUpdate), now);
    const fix = fixes.get(entity.id);
    fixes.delete(entity.id);
    if (!leg) {
      return [];
    }

    const path: VehiclePath = fix
      ? {
          from: fix.place,
          to: leg.next.place,
          departAt: fix.seenAt,
          arriveAt: leg.next.arriveAt,
        }
      : leg.path;
    return [
      {
        id: entity.id,
        ...describeRoute(tripUpdate.trip.routeId),
        path,
        delay: leg.next.delay,
        estimated: !fix,
      },
    ];
  });

  // gps fixes without a trip in the feed stay where they were seen
  for (const [id, { place, seenAt, routeId }] of fixes) {
    if (inRegion(place.lon, place.lat)) {
      vehicles.push({
        id,
        ...describeRoute(routeId),
        path: { from: place, to: place, departAt: seenAt, arriveAt: seenAt },
        delay: null,
        estimated: false,
      });
    }
  }

  return vehicles;
}
