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
  radar: { label: "radar", color: "#8fb8ff" },
  heatmap: { label: "hitte", color: "#ff8a3d" },
  pois: { label: "poi", color: "#7dd3fc" },
} satisfies Record<LayerName, { label: string; color: string }>;

interface LayerDockProps {
  visible: Record<LayerName, boolean>;
  onToggle: (layer: LayerName) => void;
  className?: string;
}

/** the layer switches, on the map they switch */
export function LayerDock({ visible, onToggle, className }: LayerDockProps) {
  return (
    <div className={cn("flex flex-wrap justify-center gap-1 glass p-1", className)}>
      {layerNames.map((layer) => {
        const dot: CSSProperties = { backgroundColor: layers[layer].color };
        return (
          <button
            key={layer}
            type="button"
            ref={hapticTrigger}
            aria-pressed={visible[layer]}
            onClick={() => onToggle(layer)}
            className={cn(
              "flex pressable items-center gap-1.5 px-2.5 py-1.5 label hover:text-text",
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
  );
}
