import { loadVehicles } from "#lib/ov.server";
import realtime from "gtfs-realtime-bindings";
import { expect, test, vi } from "vite-plus/test";

const { FeedMessage } = realtime.transit_realtime;

// ovapi rate limits, and its feeds change once a minute: a poll in between must not download them
test("a poll sends the etag it has, and a 304 keeps the feed it had", async () => {
  const sent: Array<string | null> = [];
  const body = FeedMessage.encode(
    FeedMessage.create({
      header: { gtfsRealtimeVersion: "2.0" },
      entity: [
        {
          id: "1",
          vehicle: {
            trip: { routeId: "no such route" },
            position: { latitude: 52.09, longitude: 5.11 },
            timestamp: Math.floor(Date.now() / 1000),
          },
        },
      ],
    }),
  ).finish();

  vi.stubGlobal("fetch", (url: string, init: { headers: Record<string, string> }) => {
    const etag = init.headers["if-none-match"] ?? null;
    sent.push(etag);
    const name = url.split("/").at(-1) ?? "";

    return Promise.resolve(
      etag === name
        ? new Response(null, { status: 304 })
        : new Response(new Uint8Array(body), { headers: { etag: name } }),
    );
  });

  const first = await loadVehicles();
  const second = await loadVehicles();

  // the first poll of each feed has no etag yet, the second sends the one it got
  expect(sent.filter((etag) => etag === null)).toHaveLength(2);
  expect(new Set(sent.filter(Boolean))).toEqual(new Set(["tripUpdates.pb", "vehiclePositions.pb"]));
  expect(first.map((vehicle) => vehicle.id)).toEqual(["1"]);
  expect(second).toEqual(first);
});
