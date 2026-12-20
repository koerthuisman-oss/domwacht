import type { LayerName } from "#lib/map-layers";
import { layerNames } from "#lib/map-layers";
import { cn } from "cn";
import { hapticTrigger } from "ios-haptics";
import {
  RoundedDrawer,
  RoundedDrawerBody,
  RoundedDrawerContent,
  RoundedDrawerTitle,
  RoundedDrawerTrigger,
} from "rounded-drawer";
import type { CSSProperties } from "react";

// each toggle doubles as the legend of its layer
const layers = {
  vehicles: { label: "ov", color: "#2ef2e0" },
  trains: { label: "trein", color: "#ffb02e" },
  incidents: { label: "p2000", color: "#ff3b5c" },
  aircraft: { label: "vlucht", color: "#c4f542" },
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

interface LayerMenuProps {
  visible: Record<LayerName, boolean>;
  onToggle: (layer: LayerName) => void;
  /** on a right click: only `layer`, or everything but it when it already shows alone */
  onSolo: (layer: LayerName) => void;
  /** a drawer from the bottom on a phone, a dropdown on a wide screen */
  layout: "desktop" | "mobile";
}

const triggerClass =
  "grid size-8 shrink-0 cursor-pointer place-items-center rounded-md border border-line bg-white/5 text-text hover:text-glow";

function LayersIcon() {
  return (
    <svg
      aria-hidden="true"
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeWidth="1.4"
    >
      <path d="M8 1.5 15 5 8 8.5 1 5l7-3.5ZM1 8l7 3.5L15 8M1 11l7 3.5 7-3.5" />
    </svg>
  );
}

/** the map's layer switches, behind one button. a right click shows that layer alone */
export function LayerMenu({ visible, onToggle, onSolo, layout }: LayerMenuProps) {
  const list = (
    <div className="grid grid-cols-2 gap-1">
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
              "flex pressable items-center gap-2 rounded-md px-2.5 py-2 label hover:text-text",
              visible[layer] && "bg-white/8 text-text",
            )}
          >
            <span
              className={cn(
                "size-2 rounded-full transition-opacity duration-150",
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

  if (layout === "mobile") {
    return (
      <RoundedDrawer>
        <RoundedDrawerTrigger aria-label="Kaartlagen" className={triggerClass}>
          <LayersIcon />
        </RoundedDrawerTrigger>
        <RoundedDrawerContent>
          <RoundedDrawerTitle className="px-4 pt-4 pb-2 label text-glow">lagen</RoundedDrawerTitle>
          <RoundedDrawerBody className="px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {list}
          </RoundedDrawerBody>
        </RoundedDrawerContent>
      </RoundedDrawer>
    );
  }

  return (
    <>
      <button
        type="button"
        popoverTarget="layer-menu"
        aria-label="Kaartlagen"
        title="Kaartlagen"
        className={triggerClass}
      >
        <LayersIcon />
      </button>
      {/* a native popover: closes on a click outside or escape */}
      <div
        id="layer-menu"
        popover="auto"
        className="fixed inset-auto top-15 right-3 m-0 w-64 glass p-1.5 text-text shadow-lg"
      >
        {list}
      </div>
    </>
  );
}
