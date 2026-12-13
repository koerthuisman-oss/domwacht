import { formatDelay } from "#lib/format";
import { aircraftColor, disciplineColors, lateAfter, vehicleColors } from "#lib/palette";
import type { Aircraft, Incident, LonLat, Vehicle } from "#lib/types";
import { positionAt } from "#lib/vehicle-path";
import type { FeatureCollection, Point } from "geojson";
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibre } from "maplibre-gl";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

export const basemapUrl = "https://tiles.openfreemap.org/styles/dark";

const font = ["Noto Sans Regular"];

export const layerNames = ["vehicles", "incidents", "aircraft", "radar"] as const;

export type LayerName = (typeof layerNames)[number];

/** the map layers each toggle shows and hides */
export const layerGroups = {
  vehicles: ["vehicles", "vehicle-labels"],
  incidents: ["incident-pulse", "incidents"],
  aircraft: ["aircraft"],
  radar: ["radar"],
} satisfies Record<LayerName, Array<string>>;

/** incidents younger than this pulse on the map */
export const freshMinutes = 15;

/** the color in `colors` for the value of `property` of a feature */
const colorBy = (property: string, colors: Record<string, string>): ExpressionSpecification => [
  "to-color",
  ["get", ["get", property], ["literal", colors]],
  "#ffffff",
];

function points<T>(
  items: Array<T>,
  placeOf: (item: T) => LonLat,
  properties: (item: T) => Record<string, string | number>,
): FeatureCollection<Point> {
  return {
    type: "FeatureCollection",
    features: items.map((item) => {
      const { lon, lat } = placeOf(item);
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [lon, lat] },
        // `label` is the text of the popup a click opens
        properties: properties(item),
      };
    }),
  };
}

/** the vehicles where they are at `now`. the map redraws them a few times a second */
export const vehiclePoints = (vehicles: Array<Vehicle>, now: number) =>
  points(
    vehicles,
    (vehicle) => positionAt(vehicle.path, now),
    (vehicle) => ({
      line: vehicle.line,
      kind: vehicle.kind,
      late: vehicle.delay !== null && vehicle.delay >= lateAfter ? 1 : 0,
      estimated: vehicle.estimated ? 1 : 0,
      label: [
        `${vehicle.kind} ${vehicle.line}`,
        vehicle.operator,
        vehicle.delay === null ? "no realtime delay" : formatDelay(vehicle.delay),
        vehicle.estimated ? "no gps, placed by its stop times" : "gps",
      ].join(" · "),
    }),
  );

export const incidentPoints = (incidents: Array<Incident>, now: number) =>
  points(
    incidents.flatMap(({ place, ...incident }) => (place ? [{ ...incident, place }] : [])),
    ({ place }) => place,
    (incident) => ({
      discipline: incident.discipline,
      priority: incident.priority ?? 3,
      ageMinutes: (now - incident.time) / 60_000,
      label: incident.message,
    }),
  );

export const aircraftPoints = (aircraft: Array<Aircraft>) =>
  points(
    aircraft,
    (plane) => plane,
    (plane) => ({
      callsign: plane.callsign,
      heading: plane.heading,
      label: [plane.callsign, plane.type, `${plane.altitude} ft`, `${Math.round(plane.speed)} kt`]
        .filter(Boolean)
        .join(" · "),
    }),
  );

/** a chevron pointing up, as a signed distance field so the layer can color it */
function planeIcon(size: number) {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("no 2d canvas context");
  }

  context.fillStyle = "#fff";
  context.beginPath();
  context.moveTo(size / 2, 1);
  context.lineTo(size - 2, size - 2);
  context.lineTo(size / 2, size * 0.7);
  context.lineTo(2, size - 2);
  context.closePath();
  context.fill();

  return context.getImageData(0, 0, size, size);
}

const empty: FeatureCollection = { type: "FeatureCollection", features: [] };

/** adds the sources and layers. they start empty, `setPoints` fills them */
export function addLayers(map: MapLibre) {
  // darker, cooler water and buildings, so the data stands out
  map.setPaintProperty("background", "background-color", "#020608");
  map.setPaintProperty("water", "fill-color", "#04161c");
  map.setPaintProperty("building", "fill-color", "#0a1a1e");

  map.addImage("plane", planeIcon(32), { sdf: true });

  for (const source of ["vehicles", "incidents", "aircraft"]) {
    map.addSource(source, { type: "geojson", data: empty });
  }

  map.addLayer({
    id: "vehicles",
    type: "circle",
    source: "vehicles",
    paint: {
      "circle-color": colorBy("kind", vehicleColors),
      // without gps the place is a guess, so the dot is hollow
      "circle-opacity": ["case", ["==", ["get", "estimated"], 1], 0, 1],
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.5, 14, 5],
      "circle-stroke-width": [
        "case",
        ["==", ["get", "late"], 1],
        1.5,
        ["==", ["get", "estimated"], 1],
        1,
        0,
      ],
      "circle-stroke-color": [
        "case",
        ["==", ["get", "late"], 1],
        "#ff3b5c",
        colorBy("kind", vehicleColors),
      ],
    },
  });

  map.addLayer({
    id: "vehicle-labels",
    type: "symbol",
    source: "vehicles",
    minzoom: 13,
    layout: {
      "text-field": ["get", "line"],
      "text-font": font,
      "text-size": 10,
      "text-offset": [0, -1.2],
    },
    paint: { "text-color": colorBy("kind", vehicleColors) },
  });

  map.addLayer({
    id: "incident-pulse",
    type: "circle",
    source: "incidents",
    filter: ["<", ["get", "ageMinutes"], freshMinutes],
    paint: {
      "circle-color": "transparent",
      "circle-stroke-color": colorBy("discipline", disciplineColors),
      "circle-stroke-width": 1.5,
    },
  });

  map.addLayer({
    id: "incidents",
    type: "circle",
    source: "incidents",
    paint: {
      "circle-color": colorBy("discipline", disciplineColors),
      "circle-radius": ["match", ["get", "priority"], 1, 7, 2, 5.5, 4],
      // older incidents fade out over two hours
      "circle-opacity": ["interpolate", ["linear"], ["get", "ageMinutes"], 0, 0.95, 120, 0.25],
      "circle-blur": 0.3,
    },
  });

  map.addLayer({
    id: "aircraft",
    type: "symbol",
    source: "aircraft",
    layout: {
      "icon-image": "plane",
      "icon-size": 0.5,
      "icon-rotate": ["get", "heading"],
      "icon-rotation-alignment": "map",
      "icon-allow-overlap": true,
      "text-field": ["get", "callsign"],
      "text-font": font,
      "text-size": 9,
      "text-offset": [0, 1.4],
      "text-optional": true,
    },
    paint: { "icon-color": aircraftColor, "text-color": aircraftColor },
  });
}

export function setPoints(map: MapLibre, source: string, data: FeatureCollection) {
  void map.getSource<GeoJSONSource>(source)?.setData(data);
}

/** moves the vehicles along their paths a few times a second. returns a function that stops it */
export function animateVehicles(map: MapLibre, vehicles: Array<Vehicle>) {
  const draw = () => setPoints(map, "vehicles", vehiclePoints(vehicles, Date.now()));
  draw();
  const timer = setInterval(draw, 250);
  return () => clearInterval(timer);
}

/** makes fresh incidents ripple. returns a function that stops it */
export function animatePulse(map: MapLibre) {
  let frame = 0;

  const draw = (time: number) => {
    const progress = (time % 1800) / 1800;
    map.setPaintProperty("incident-pulse", "circle-radius", 6 + progress * 22);
    map.setPaintProperty("incident-pulse", "circle-stroke-opacity", 1 - progress);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return () => cancelAnimationFrame(frame);
}

const rainViewerIndex = v.object({
  host: v.string(),
  radar: v.object({ past: v.array(v.object({ path: v.string() })) }),
});

/** shows the latest rain radar frame of rainviewer, under the data layers */
export async function showLatestRadar(map: MapLibre) {
  const response = await fetch("https://api.rainviewer.com/public/weather-maps.json");
  if (!response.ok) {
    return;
  }

  const { host, radar } = v.parse(rainViewerIndex, await response.json());
  const frame = radar.past.at(-1);
  if (!frame) {
    return;
  }

  // the free tiles stop at zoom 7, the map stretches them beyond that
  const tiles = [`${host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`];

  if (map.getSource("radar")) {
    map.removeLayer("radar");
    map.removeSource("radar");
  }
  map.addSource("radar", { type: "raster", tiles, tileSize: 256, maxzoom: 7 });
  map.addLayer(
    { id: "radar", type: "raster", source: "radar", paint: { "raster-opacity": 0.55 } },
    "vehicles",
  );
}
