import type { LayerName } from "#lib/map-layers";
import { layerNames } from "#lib/map-layers";
import { cn } from "cn";

interface LayerTogglesProps {
  visible: Record<LayerName, boolean>;
  onToggle: (layer: LayerName) => void;
}

export function LayerToggles({ visible, onToggle }: LayerTogglesProps) {
  return (
    <div className="flex flex-wrap gap-1">
      {layerNames.map((layer) => (
        <button
          key={layer}
          type="button"
          aria-pressed={visible[layer]}
          onClick={() => onToggle(layer)}
          className={cn(
            "border px-2 py-1 label",
            visible[layer] ? "border-glow bg-glow/10 text-glow" : "border-line",
          )}
        >
          {layer}
        </button>
      ))}
    </div>
  );
}
