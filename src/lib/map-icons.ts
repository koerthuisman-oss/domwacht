import {
  Ambulance,
  Bike,
  Bridge,
  CarFront,
  Cctv,
  CircleAlert,
  Construction,
  FireExtinguisher,
  Flame,
  Hospital,
  LifeBuoy,
  OctagonX,
  Shield,
  Signpost,
  SquareParking,
  TrafficCone,
  TrainFront,
  TramFront,
  TriangleAlert,
  Waves,
  Webcam,
  Wind,
} from "lucide";
import type { IconNode } from "lucide";
import type { Map as MapLibre } from "maplibre-gl";

// maplibre draws images, not svg. so each lucide icon is drawn once on a canvas, in a dark
// square with a colored edge, and added to the map as an image per color it is used in

/** the lucide icons the map uses */
export const icons = {
  ambulance: Ambulance,
  bike: Bike,
  bridge: Bridge,
  car: CarFront,
  cctv: Cctv,
  alert: CircleAlert,
  construction: Construction,
  extinguisher: FireExtinguisher,
  flame: Flame,
  hospital: Hospital,
  buoy: LifeBuoy,
  closed: OctagonX,
  shield: Shield,
  signpost: Signpost,
  parking: SquareParking,
  cone: TrafficCone,
  train: TrainFront,
  tram: TramFront,
  warning: TriangleAlert,
  waves: Waves,
  webcam: Webcam,
  wind: Wind,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof icons;

/** images are drawn at twice their size, so they stay sharp on hidpi screens */
const pixelRatio = 2;
/** a marker's size on screen, in css pixels */
const markerSize = 22;
const iconSize = 13;
const edge = 1.25;
const corner = 2;
const darkFill = "#020608e6";

/** the name of the map image of `icon` in `color` */
export const markerImage = (icon: IconName, color: string) => `marker-${icon}-${color.slice(1)}`;

/** the name of the stretchable line number badge for a vehicle kind and style */
export const badgeImage = (color: string, filled: boolean, late: boolean) =>
  `badge-${color.slice(1)}-${filled ? "filled" : "hollow"}${late ? "-late" : ""}`;

function canvas(width: number, height: number) {
  const context = new OffscreenCanvas(width * pixelRatio, height * pixelRatio).getContext("2d");

  if (!context) {
    throw new Error("no 2d canvas context");
  }

  context.scale(pixelRatio, pixelRatio);
  return context;
}

function svgOf(icon: IconNode, color: string) {
  const children = icon
    .map(([tag, attributes]) => {
      const pairs = Object.entries(attributes).map(([name, value]) => `${name}="${value ?? ""}"`);
      return `<${tag} ${pairs.join(" ")}/>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${children}</svg>`;
}

async function markerData(icon: IconName, color: string) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgOf(icons[icon], color))}`;
  await image.decode();

  const context = canvas(markerSize, markerSize);
  context.beginPath();
  context.roundRect(edge, edge, markerSize - edge * 2, markerSize - edge * 2, corner);
  context.fillStyle = darkFill;
  context.fill();
  context.lineWidth = edge;
  context.strokeStyle = color;
  context.stroke();

  const inset = (markerSize - iconSize) / 2;
  context.drawImage(image, inset, inset, iconSize, iconSize);

  return context.getImageData(0, 0, markerSize * pixelRatio, markerSize * pixelRatio);
}

/** adds a marker image for each icon and color pair the map uses */
export async function addMarkerImages(map: MapLibre, markers: Array<[IconName, string]>) {
  await Promise.all(
    markers.map(async ([icon, color]) => {
      const name = markerImage(icon, color);

      if (!map.hasImage(name)) {
        map.addImage(name, await markerData(icon, color), { pixelRatio });
      }
    }),
  );
}

/**
 * a badge for line numbers: a small square-cornered rectangle that maplibre stretches around
 * its text. filled for vehicles with gps, hollow for estimated ones, a red edge when late
 */
export function addBadgeImage(map: MapLibre, color: string, filled: boolean, late: boolean) {
  const name = badgeImage(color, filled, late);
  if (map.hasImage(name)) {
    return;
  }

  const width = 16;
  const height = 14;
  const context = canvas(width, height);
  context.beginPath();
  context.roundRect(edge, edge, width - edge * 2, height - edge * 2, corner);
  context.fillStyle = filled ? color : darkFill;
  context.fill();
  context.lineWidth = edge;
  context.strokeStyle = late ? "#ff3b5c" : color;
  context.stroke();

  // the middle stretches, the corners and edges stay as drawn
  const scaled = (value: number) => value * pixelRatio;
  map.addImage(name, context.getImageData(0, 0, scaled(width), scaled(height)), {
    pixelRatio,
    stretchX: [[scaled(4), scaled(width - 4)]],
    stretchY: [[scaled(4), scaled(height - 4)]],
    content: [scaled(3), scaled(2), scaled(width - 3), scaled(height - 2)],
  });
}
