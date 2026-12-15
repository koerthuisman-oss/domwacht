import { bounds } from "#lib/region";
import type { Webcam } from "#lib/types";
import { env } from "cloudflare:workers";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// windy's webcams api, with a free key from api.windy.com/keys. the free tier's image urls
// carry a token that runs out after 10 minutes, so the feed refreshes well within that
const [west, south, east, north] = bounds;
const url =
  "https://api.windy.com/webcams/api/v3/webcams" +
  `?bbox=${north},${east},${south},${west}&limit=50&include=images,location,urls`;

const response = v.object({
  webcams: v.array(
    v.object({
      webcamId: v.union([v.number(), v.string()]),
      title: v.string(),
      status: v.string(),
      lastUpdatedOn: v.string(),
      images: v.object({
        current: v.object({ preview: v.string() }),
        sizes: v.object({ preview: v.object({ width: v.number(), height: v.number() }) }),
      }),
      location: v.object({ latitude: v.number(), longitude: v.number() }),
      urls: v.object({ detail: v.string() }),
    }),
  ),
});

/** the live webcams in the region. empty without a windy key */
export async function loadWebcams(): Promise<Array<Webcam>> {
  const key = env.WINDY_API_KEY;
  if (!key) {
    return [];
  }

  const result = await fetch(url, {
    headers: { "x-windy-api-key": key },
    signal: AbortSignal.timeout(8000),
  });

  if (!result.ok) {
    throw new Error(`windy answered ${result.status}`);
  }

  return v
    .parse(response, await result.json())
    .webcams.filter((webcam) => webcam.status === "active")
    .map((webcam) => ({
      id: String(webcam.webcamId),
      // "Amersfoort › South-east: Rijksweg"
      title: webcam.title,
      lon: webcam.location.longitude,
      lat: webcam.location.latitude,
      image: webcam.images.current.preview,
      width: webcam.images.sizes.preview.width,
      height: webcam.images.sizes.preview.height,
      url: webcam.urls.detail,
      updatedAt: Date.parse(webcam.lastUpdatedOn),
    }));
}
