import type { Map as MapLibre } from "maplibre-gl";

/** One pointer orbits the current map center. MapLibre keeps pinch and wheel zoom. */
export function orbitCamera(map: MapLibre) {
  const canvas = map.getCanvas();
  let drag: { id: number; x: number; y: number; bearing: number; pitch: number } | undefined;
  const touchAction = canvas.style.touchAction;
  canvas.style.touchAction = "none";
  map.dragPan.disable();
  map.scrollZoom.enable({ around: "center" });
  map.touchZoomRotate.enable({ around: "center" });

  function start(event: PointerEvent) {
    // Let MapLibre take over as soon as a second finger joins.
    if (!event.isPrimary) {
      drag = undefined;
      return;
    }
    if (event.button !== 0 || event.ctrlKey || event.shiftKey) {
      return;
    }
    map.stop();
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
    if (!drag || drag.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 3) {
      return;
    }
    map.jumpTo({
      bearing: drag.bearing + dx * 0.4,
      pitch: Math.max(0, Math.min(map.getMaxPitch(), drag.pitch - dy * 0.25)),
    });
  }

  function end(event: PointerEvent) {
    if (drag?.id === event.pointerId) {
      drag = undefined;
    }
  }

  canvas.addEventListener("pointerdown", start);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("lostpointercapture", end);
  return () => {
    canvas.removeEventListener("pointerdown", start);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("lostpointercapture", end);
    if (drag && canvas.hasPointerCapture(drag.id)) {
      canvas.releasePointerCapture(drag.id);
    }
    canvas.style.touchAction = touchAction;
    map.dragPan.enable();
    map.scrollZoom.enable();
    map.touchZoomRotate.enable();
  };
}
