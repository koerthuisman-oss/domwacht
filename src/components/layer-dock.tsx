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
  // parked: ships. ships: { label: "schip", color: "#5ad1ff" },
  roads: { label: "weg", color: "#ff7a45" },
  air: { label: "lucht", color: "#ffd54f" },
  parking: { label: "park", color: "#7dff7a" },
  water: { label: "water", color: "#5aa9ff" },
  cameras: { label: "camera", color: "#f472b6" },
  luchtfoto: { label: "foto", color: "#d6c7a1" },
  radar: { label: "radar", color: "#8fb8ff" },
  heatmap: { label: "hitte", color: "#ff8a3d" },
  pois: { label: "poi", color: "#7dd3fc" },
} satisfies Record<LayerName, { label: string; color: string }>;

interface LayerDockProps {
  visible: Record<LayerName, boolean>;
  onToggle: (layer: LayerName) => void;
  /** on a right click: only `layer`, or everything but it when it already shows alone */
  onSolo: (layer: LayerName) => void;
  className?: string;
}

/**
 * the layer switches, on the map they switch. one row you swipe sideways. an edge fades out
 * only while there are more switches past it, so a faded edge reads as "more this way".
 * a right click shows that layer alone, a second one everything but it
 */
export function LayerDock({ visible, onToggle, onSolo, className }: LayerDockProps) {
  return (
    <div className={cn("overflow-clip glass", className)}>
      <div className="scroll-x flex gap-1 overflow-x-auto overscroll-x-contain p-1">
        {layerNames.map((layer) => {
          const dot: CSSProperties = { backgroundColor: layers[layer].color };
          return (
            <button
              key={layer}
              type="button"
              ref={hapticTrigger}
              aria-pressed={visible[layer]}
              onClick={() => onToggle(layer)}
              onContextMenu={(event) => {
                event.preventDefault();
                onSolo(layer);
              }}
              className={cn(
                "flex shrink-0 pressable items-center gap-1.5 px-2.5 py-1.5 label hover:text-text",
                visible[layer] && "bg-white/8 text-text",
              )}
            >
              <span
                className={cn(
                  "size-2 transition-opacity duration-150",
                  !visible[layer] && "opacity-25",
                )}
                style={dot}
              />
              {layers[layer].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
