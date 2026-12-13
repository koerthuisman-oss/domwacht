import type { LayerName } from "#lib/map-layers";
import { layerNames } from "#lib/map-layers";
import { cn } from "cn";
import { hapticTrigger } from "ios-haptics";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";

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

/**
 * the layer switches, on the map they switch. one row you swipe sideways. an edge fades out
 * only while there are more switches past it, so a faded edge reads as "more this way"
 */
export function LayerDock({ visible, onToggle, className }: LayerDockProps) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ start: false, end: false });

  useEffect(() => {
    const element = row.current;
    if (!element) {
      return undefined;
    }
    const measure = () => {
      const { scrollLeft, scrollWidth, clientWidth } = element;
      const start = scrollLeft > 1;
      const end = scrollLeft + clientWidth < scrollWidth - 1;
      setMore((current) =>
        current.start === start && current.end === end ? current : { start, end },
      );
    };
    measure();
    element.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, []);

  const fade: CSSProperties = {
    "--fade-start": more.start ? "24px" : "0px",
    "--fade-end": more.end ? "24px" : "0px",
  };

  return (
    <div className={cn("overflow-clip glass", className)}>
      <div
        ref={row}
        className="scroll-x flex gap-1 overflow-x-auto overscroll-x-contain p-1"
        style={fade}
      >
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
