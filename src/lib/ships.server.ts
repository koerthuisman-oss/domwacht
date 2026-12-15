import { bounds } from "#lib/region";
import type { Ship } from "#lib/types";
import { env } from "cloudflare:workers";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// aisstream.io streams ais over a websocket, with a free key. a load listens for a few seconds
// and adds what it hears to the ships it knew
const streamUrl = "https://stream.aisstream.io/v0/stream";
const listenFor = 6000;
/** a ship not heard from this long has left, or moored with its transponder off */
const forgetAfter = 20 * 60_000;

const message = v.object({
  MessageType: v.literal("PositionReport"),
  MetaData: v.object({
    MMSI: v.number(),
    ShipName: v.string(),
    latitude: v.number(),
    longitude: v.number(),
  }),
  Message: v.object({
    PositionReport: v.object({ Sog: v.number(), Cog: v.number(), TrueHeading: v.number() }),
  }),
});

const ships = new Map<string, Ship>();

async function listen(key: string) {
  const response = await fetch(streamUrl, { headers: { Upgrade: "websocket" } });
  const socket = response.webSocket;

  if (!socket) {
    throw new Error(`aisstream answered ${response.status} without a websocket`);
  }

  socket.accept();

  const [west, south, east, north] = bounds;
  socket.send(
    JSON.stringify({
      APIKey: key,
      BoundingBoxes: [
        [
          [south, west],
          [north, east],
        ],
      ],
      FilterMessageTypes: ["PositionReport"],
    }),
  );

  socket.addEventListener("message", ({ data }) => {
    const parsed = v.safeParse(message, typeof data === "string" ? JSON.parse(data) : null);

    if (!parsed.success) {
      return;
    }

    const { MetaData: meta, Message: body } = parsed.output;
    const report = body.PositionReport;
    ships.set(String(meta.MMSI), {
      id: String(meta.MMSI),
      name: meta.ShipName.trim() || String(meta.MMSI),
      lon: meta.longitude,
      lat: meta.latitude,
      speed: report.Sog,
      // 511 means the heading is unknown, the course over ground is the next best
      heading: report.TrueHeading === 511 ? report.Cog : report.TrueHeading,
      seenAt: Date.now(),
    });
  });

  await new Promise<void>((resolve) => {
    setTimeout(resolve, listenFor);
  });

  socket.close();
}

/** the ships in the region. empty without an aisstream key */
export async function loadShips(): Promise<Array<Ship>> {
  const key = env.AISSTREAM_API_KEY;
  if (!key) {
    return [];
  }

  await listen(key);

  const now = Date.now();
  for (const [id, ship] of ships) {
    if (now - ship.seenAt > forgetAfter) {
      ships.delete(id);
    }
  }

  return [...ships.values()];
}
