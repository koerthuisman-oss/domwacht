import type { Map as MapLibre } from "maplibre-gl";

// ctrl-click on a mac is a right click: no context menu mid-turn
function menu(event: MouseEvent) {
  if (event.ctrlKey) {
    event.preventDefault();
  }
}

/**
 * camera controls like google maps: a drag pans, a drag with ctrl or shift held turns and tilts
 * the camera around the middle of the screen. the wheel zooms toward the cursor, and touch keeps
 * maplibre's pinch, twist and two-finger tilt. returns the cleanup
 */
export function orbitCamera(map: MapLibre) {
  const canvas = map.getCanvasContainer();
  let drag: { id: number; x: number; y: number; bearing: number; pitch: number } | undefined;

  // shift-drag would draw maplibre's zoom box and ctrl-drag would run its own rotate
  map.boxZoom.disable();
  map.dragRotate.disable();
  map.dragPan.enable();
  map.scrollZoom.enable();
  map.touchZoomRotate.enable();
  map.touchPitch.enable();

  // pointer events fire before the mouse events maplibre listens to, so it never starts a pan
  function start(event: PointerEvent) {
    if (event.pointerType !== "mouse" || event.button !== 0) {
      return;
    }

    if (!event.ctrlKey && !event.shiftKey && !event.metaKey) {
      return;
    }

    event.preventDefault();
    map.stop();
    map.dragPan.disable();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      bearing: map.getBearing(),
      pitch: map.getPitch(),
    };
    canvas.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (drag?.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    map.jumpTo({
      bearing: drag.bearing + dx * 0.4,
      pitch: Math.max(0, Math.min(map.getMaxPitch(), drag.pitch - dy * 0.3)),
    });
  }

  function end(event: PointerEvent) {
    if (drag?.id === event.pointerId) {
      drag = undefined;
      map.dragPan.enable();
    }
  }

  canvas.addEventListener("pointerdown", start, { capture: true });
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", end);
  canvas.addEventListener("contextmenu", menu);
  return () => {
    canvas.removeEventListener("pointerdown", start, { capture: true });
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("lostpointercapture", end);
    canvas.removeEventListener("contextmenu", menu);
    if (drag && canvas.hasPointerCapture(drag.id)) {
      canvas.releasePointerCapture(drag.id);
    }
    map.boxZoom.enable();
    map.dragRotate.enable();
    map.dragPan.enable();
  };
}
