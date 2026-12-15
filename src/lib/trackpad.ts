import type { Map as MapLibre } from "maplibre-gl";

/** wheel events this close together are one gesture, momentum included */
const gestureGap = 200;

/**
 * whether a wheel event comes from a trackpad. browsers don't say, so: lines or pages are a
 * mouse wheel (firefox), a sideways delta is a trackpad, and chrome and safari still send the
 * old `wheelDeltaY`, which is exactly -3 times `deltaY` for a trackpad and not for a wheel
 */
function fromTrackpad(event: WheelEvent) {
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) {
    return false;
  }

  if (event.deltaX !== 0) {
    return true;
  }

  // not in the standard, so not in the dom types
  if ("wheelDeltaY" in event && typeof event.wheelDeltaY === "number" && event.wheelDeltaY !== 0) {
    return event.wheelDeltaY === -3 * event.deltaY;
  }

  return true;
}

/**
 * makes a trackpad work like a maps app: two fingers pan, a pinch zooms. a pinch arrives as a
 * wheel event with ctrl held, and maplibre already zooms on that. a mouse wheel still zooms.
 * listens on `element`, around the map, before maplibre sees the event. returns the cleanup
 */
export function panWithTrackpad(map: MapLibre, element: HTMLElement) {
  let trackpad = false;
  let lastAt = 0;

  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey) {
      return;
    }

    // one gesture stays one kind, so its momentum tail can't flip to zooming
    if (event.timeStamp - lastAt > gestureGap) {
      trackpad = fromTrackpad(event);
    }

    lastAt = event.timeStamp;

    if (!trackpad) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    map.panBy([event.deltaX, event.deltaY], { duration: 0 });
  };

  element.addEventListener("wheel", onWheel, { capture: true, passive: false });
  return () => element.removeEventListener("wheel", onWheel, { capture: true });
}
