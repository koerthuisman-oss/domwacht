import { useNow } from "#hooks/use-now";
import {
  addLayers,
  aircraftPoints,
  animatePulse,
  animateVehicles,
  basemapUrl,
  incidentPoints,
  layerGroups,
  layerNames,
  setPoints,
  showLatestRadar,
} from "#lib/map-layers";
import type { LayerName } from "#lib/map-layers";
import { center } from "#lib/region";
import type { Aircraft, Incident, Vehicle } from "#lib/types";
import type { Map as MapLibre } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";

export interface MapFocus {
  lon: number;
  lat: number;
  /** changes on every click, so clicking the same incident twice flies there again */
  key: number;
}

interface CityMapProps {
  vehicles: Array<Vehicle>;
  incidents: Array<Incident>;
  aircraft: Array<Aircraft>;
  visible: Record<LayerName, boolean>;
  focus: MapFocus | null;
}

const clickableLayers = ["vehicles", "incidents", "aircraft"];
const radarRefresh = 5 * 60_000;

export function CityMap({ vehicles, incidents, aircraft, visible, focus }: CityMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre>();
  const [pointer, setPointer] = useState<{ lon: number; lat: number }>();
  const now = useNow();

  // maplibre is large and needs a browser, so it loads after the page does
  useEffect(() => {
    let created: MapLibre | undefined;
    let cancelled = false;
    let stopPulse: (() => void) | undefined;
    let radarTimer: ReturnType<typeof setInterval> | undefined;

    async function create() {
      const [{ Map, Popup, setWorkerUrl }, { default: workerUrl }] = await Promise.all([
        import("maplibre-gl"),
        // maplibre finds its worker by a path vite can't follow, so vite bundles it here
        import("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"),
      ]);
      setWorkerUrl(workerUrl);
      if (cancelled || !container.current) {
        return;
      }

      const instance = new Map({
        container: container.current,
        style: basemapUrl,
        center,
        zoom: 11.5,
        attributionControl: { compact: true },
      });
      created = instance;

      instance.on("load", () => {
        addLayers(instance);
        stopPulse = animatePulse(instance);
        void showLatestRadar(instance);
        radarTimer = setInterval(() => void showLatestRadar(instance), radarRefresh);
        setMap(instance);
      });

      instance.on("mousemove", ({ lngLat }) => setPointer({ lon: lngLat.lng, lat: lngLat.lat }));

      for (const layer of clickableLayers) {
        instance.on("click", layer, ({ features, lngLat }) => {
          const label: unknown = features?.[0]?.properties["label"];
          // set as text, the labels come from scraped pages
          if (typeof label === "string") {
            new Popup().setLngLat(lngLat).setText(label).addTo(instance);
          }
        });
        instance.on("mouseenter", layer, () => {
          instance.getCanvas().style.cursor = "pointer";
        });
        instance.on("mouseleave", layer, () => {
          instance.getCanvas().style.cursor = "";
        });
      }
    }

    void create();

    return () => {
      cancelled = true;
      stopPulse?.();
      clearInterval(radarTimer);
      created?.remove();
    };
  }, []);

  useEffect(() => (map ? animateVehicles(map, vehicles) : undefined), [map, vehicles]);

  // the age of an incident changes every second, but redrawing every minute is enough
  const minute = Math.floor(now / 60_000);
  useEffect(() => {
    if (map) {
      setPoints(map, "incidents", incidentPoints(incidents, minute * 60_000));
    }
  }, [map, incidents, minute]);

  useEffect(() => {
    if (map) {
      setPoints(map, "aircraft", aircraftPoints(aircraft));
    }
  }, [map, aircraft]);

  useEffect(() => {
    if (!map) {
      return;
    }
    for (const name of layerNames) {
      const visibility = visible[name] ? "visible" : "none";
      for (const layer of layerGroups[name]) {
        if (map.getLayer(layer)) {
          map.setLayoutProperty(layer, "visibility", visibility);
        }
      }
    }
  }, [map, visible]);

  useEffect(() => {
    if (map && focus) {
      map.flyTo({ center: [focus.lon, focus.lat], zoom: 14 });
    }
  }, [map, focus]);

  return (
    <div className="relative size-full">
      <div ref={container} className="size-full" />

      {/* hud: corner brackets, a crosshair and the coordinates under the pointer */}
      <div className="pointer-events-none absolute inset-3">
        <div className="absolute top-0 left-0 size-4 border-t border-l border-glow" />
        <div className="absolute top-0 right-0 size-4 border-t border-r border-glow" />
        <div className="absolute bottom-0 left-0 size-4 border-b border-l border-glow" />
        <div className="absolute right-0 bottom-0 size-4 border-r border-b border-glow" />
      </div>
      <div className="pointer-events-none absolute top-1/2 left-1/2 size-6 -translate-1/2 opacity-30">
        <div className="absolute top-1/2 h-px w-full bg-glow" />
        <div className="absolute left-1/2 h-full w-px bg-glow" />
      </div>
      <div className="pointer-events-none absolute bottom-5 left-5 label">
        {pointer ? `${pointer.lat.toFixed(5)}N ${pointer.lon.toFixed(5)}E` : "awaiting fix"}
      </div>
    </div>
  );
}
