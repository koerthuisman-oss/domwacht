import { layerNames } from "#lib/map-layers";
import type { LayerName } from "#lib/map-layers";
import { atomWithStorage, createJSONStorage } from "jotai/utils";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

/** every layer starts on */
const allOn: Record<LayerName, boolean> = {
  vehicles: true,
  trains: true,
  incidents: true,
  aircraft: true,
  // parked: ships. ships: true,
  roads: true,
  air: true,
  parking: true,
  water: true,
  cameras: true,
  luchtfoto: true,
  radar: true,
  heatmap: true,
  pois: true,
};

const stored = v.record(v.string(), v.boolean());

const json = createJSONStorage<unknown>(() => localStorage);

/**
 * the switches as this browser left them. read once the page is up, so the server's render and
 * the first one in the browser agree. a layer added since, or a broken or blocked storage,
 * falls back to on
 */
export const visibleLayersAtom = atomWithStorage<Record<LayerName, boolean>>(
  "domwacht:layers",
  allOn,
  {
    getItem(key, initialValue) {
      try {
        const parsed = v.safeParse(stored, json.getItem(key, null));
        if (!parsed.success) {
          return initialValue;
        }

        const layers = { ...allOn };

        for (const name of layerNames) {
          layers[name] = parsed.output[name] ?? true;
        }

        return layers;
      } catch {
        return initialValue;
      }
    },

    setItem(key, value) {
      try {
        json.setItem(key, value);
      } catch {
        // private mode or full: the switches still work, they just aren't kept
      }
    },

    removeItem(key) {
      try {
        json.removeItem(key);
      } catch {
        // as above
      }
    },
  },
);
