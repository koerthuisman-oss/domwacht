import { ArrowUpRightIcon } from "./icons";
import { streetViewUrl } from "#lib/street-view";
import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useState } from "react";

/** close enough to stand in the street: from here on street view is offered */
export const streetViewZoom = 17;

/** a quarter turn would lose your bearings, an eighth keeps the street in view */
const turn = 45;

interface View {
  bearing: number;
  zoom: number;
  lon: number;
  lat: number;
}

function read(map: MapLibre): View {
  const center = map.getCenter();
  return { bearing: map.getBearing(), zoom: map.getZoom(), lon: center.lng, lat: center.lat };
}

const buttonClass =
  "grid size-10.5 place-items-center bg-panel/75 text-dim shadow-[0_6px_24px_#0006] hover:text-glow contrast-more:bg-[#010405] [@media(prefers-reduced-transparency:reduce)]:bg-panel";

/**
 * buttons for what a drag with ctrl or shift does: turn left, turn right, and a compass that
 * points north and turns the map back to it. close in, a link to street view at the middle
 */
export function MapControls({ map }: { map: MapLibre }) {
  const [view, setView] = useState(() => read(map));

  useEffect(() => {
    const update = () => setView(read(map));
    map.on("move", update);
    return () => {
      map.off("move", update);
    };
  }, [map]);

  // turning keeps the tilt and the middle of the screen, so a searched address stays put
  function rotate(by: number) {
    map.easeTo({ bearing: map.getBearing() + by, duration: 300 });
  }

  return (
    <div className="pointer-events-auto absolute right-2 bottom-2 flex flex-col items-end gap-px">
      <button
        type="button"
        aria-label="Kaart naar links draaien"
        title="Naar links draaien"
        className={buttonClass}
        onClick={() => rotate(-turn)}
      >
        <TurnIcon aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Noorden boven"
        title="Noorden boven"
        className={buttonClass}
        onClick={() => map.easeTo({ bearing: 0, duration: 300 })}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          style={{ transform: `rotate(${-view.bearing}deg)` }}
        >
          <path d="M12 2l4 10h-8z" className="fill-glow" />
          <path d="M12 22l-4-10h8z" className="fill-current" />
        </svg>
      </button>
      <button
        type="button"
        aria-label="Kaart naar rechts draaien"
        title="Naar rechts draaien"
        className={buttonClass}
        onClick={() => rotate(turn)}
      >
        <TurnIcon aria-hidden="true" className="-scale-x-100" />
      </button>
      {view.zoom >= streetViewZoom && (
        <a
          href={streetViewUrl(view)}
          target="_blank"
          rel="noreferrer"
          aria-label="Street View op het midden van de kaart, opent Google Maps"
          title="Street View"
          className={`${buttonClass} mt-2 w-auto grid-flow-col gap-1 px-2.5 text-[0.625rem] tracking-[0.08em] uppercase`}
        >
          street view
          <ArrowUpRightIcon width={12} height={12} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

function TurnIcon({ className, ...props }: { className?: string; "aria-hidden"?: "true" }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 3v6h6" />
    </svg>
  );
}
