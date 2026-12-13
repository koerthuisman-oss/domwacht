import { cn } from "cn";
import type { CSSProperties } from "react";

interface SheetTabsProps<T extends string> {
  tabs: ReadonlyArray<T>;
  active: T;
  onChange: (tab: T) => void;
}

/**
 * a segmented control. the highlight slides to the tab you pick, a transition, so tapping
 * another tab halfway turns it around from where it is
 */
export function SheetTabs<T extends string>({ tabs, active, onChange }: SheetTabsProps<T>) {
  const index = tabs.indexOf(active);
  const indicator: CSSProperties = {
    width: `${100 / tabs.length}%`,
    transform: `translateX(${index * 100}%)`,
  };

  return (
    <div className="relative grid auto-cols-fr grid-flow-col bg-white/5 p-0.5">
      <div className="absolute inset-0.5">
        <div
          className="h-full bg-glow/15 ring-1 ring-glow/40 transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={indicator}
        />
      </div>
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={tab === active}
          onClick={() => onChange(tab)}
          className={cn("relative pressable py-1.5 label", tab === active && "text-glow")}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
