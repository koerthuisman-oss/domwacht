import ambulanceSvg from "../icons/ambulance.svg?raw";
import bikeSvg from "../icons/bicycle.svg?raw";
import bridgeSvg from "../icons/bridge-2.svg?raw";
import carSvg from "../icons/car-front.svg?raw";
import cctvSvg from "../icons/cctv.svg?raw";
import alertSvg from "../icons/alert-circle.svg?raw";
import constructionSvg from "../icons/road-barrier.svg?raw";
import extinguisherSvg from "../icons/fire-extinguisher.svg?raw";
import flameSvg from "../icons/fire.svg?raw";
import hospitalSvg from "../icons/hospital.svg?raw";
import buoySvg from "../icons/lifebuoy.svg?raw";
import closedSvg from "../icons/x-octagon.svg?raw";
import shieldSvg from "../icons/shield.svg?raw";
import signpostSvg from "../icons/signpost.svg?raw";
import parkingSvg from "../icons/parking-square.svg?raw";
import coneSvg from "../icons/traffic-cone.svg?raw";
import trainSvg from "../icons/train.svg?raw";
import tramSvg from "../icons/tram.svg?raw";
import warningSvg from "../icons/alert-triangle.svg?raw";
import webcamSvg from "../icons/webcam.svg?raw";
import planeSvg from "../icons/plane.svg?raw";
import type { Map as MapLibre } from "maplibre-gl";

const icons = {
  ambulance: ambulanceSvg,
  bike: bikeSvg,
  bridge: bridgeSvg,
  car: carSvg,
  cctv: cctvSvg,
  alert: alertSvg,
  construction: constructionSvg,
  extinguisher: extinguisherSvg,
  flame: flameSvg,
  hospital: hospitalSvg,
  buoy: buoySvg,
  closed: closedSvg,
  shield: shieldSvg,
  signpost: signpostSvg,
  parking: parkingSvg,
  cone: coneSvg,
  train: trainSvg,
  tram: tramSvg,
  warning: warningSvg,
  webcam: webcamSvg,
};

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

async function decodeIcon(svg: string, color: string) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replaceAll("currentColor", color))}`;
  await image.decode();
  return image;
}

export async function planeIcon(size: number) {
  const image = await decodeIcon(planeSvg, "#fff");
  const context = canvas(size / pixelRatio, size / pixelRatio);
  context.drawImage(image, 0, 0, size / pixelRatio, size / pixelRatio);
  return context.getImageData(0, 0, size, size);
}

async function markerData(icon: IconName, color: string) {
  const image = await decodeIcon(icons[icon], color);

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
