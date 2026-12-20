import type { LayerName } from "#lib/map-layers";
import { layerNames } from "#lib/map-layers";
import { cn } from "cn";
import { hapticTrigger } from "ios-haptics";
import type { CSSProperties } from "react";

// each toggle doubles as the legend of its layer
const layers = {
  vehicles: { label: "ov", color: "#2ef2e0" },
  trains: { label: "trein", color: "#ffb02e" },
  incidents: { label: "p2000", color: "#ff3b5c" },
  aircraft: { label: "vlucht", color: "#c4f542" },
  roads: { label: "weg", color: "#ff7a45" },
  parking: { label: "park", color: "#7dff7a" },
  cameras: { label: "camera", color: "#f472b6" },
  luchtfoto: { label: "foto", color: "#d6c7a1" },
  radar: { label: "radar", color: "#8fb8ff" },
  heatmap: { label: "hitte", color: "#ff8a3d" },
  pois: { label: "poi", color: "#7dd3fc" },
} satisfies Record<LayerName, { label: string; color: string }>;

interface LayerMenuProps {
  visible: Record<LayerName, boolean>;
  onToggle: (layer: LayerName) => void;
  /** on a right click: only `layer`, or everything but it when it already shows alone */
  onSolo: (layer: LayerName) => void;
}

/** the map's layer switches, a tab of their own. a right click shows that layer alone */
export function LayerMenu({ visible, onToggle, onSolo }: LayerMenuProps) {
  return (
    <ul className="grid gap-1 px-2 pb-3">
      {layerNames.map((layer) => {
        const dot: CSSProperties = { backgroundColor: layers[layer].color };
        return (
          <li key={layer}>
            <button
              type="button"
              ref={hapticTrigger}
              aria-pressed={visible[layer]}
              onClick={() => onToggle(layer)}
              onContextMenu={(event) => {
                event.preventDefault();
                onSolo(layer);
              }}
              className={cn(
                "flex w-full cursor-pointer items-center gap-3 bg-white/4 px-3 py-2.5 text-left text-dim transition-[transform,background-color,color] duration-150 ease-out hover:bg-white/8 active:scale-[0.985]",
                visible[layer] && "bg-white/10 text-text",
              )}
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full transition-opacity duration-150",
                  !visible[layer] && "opacity-25",
                )}
                style={dot}
              />
              {layers[layer].label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
