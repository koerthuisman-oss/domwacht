import { cn } from "cn";
import { hapticTrigger } from "ios-haptics";
import type { CSSProperties } from "react";

interface SheetTabsProps<T extends string> {
  tabs: ReadonlyArray<T>;
  active: T;
  /** false when no tab is picked. the highlight fades out where it stands */
  open?: boolean;
  onChange: (tab: T) => void;
}

/**
 * a segmented control. the highlight slides to the tab you pick, a transition, so tapping
 * another tab halfway turns it around from where it is
 */
export function SheetTabs<T extends string>({
  tabs,
  active,
  open = true,
  onChange,
}: SheetTabsProps<T>) {
  const index = tabs.indexOf(active);
  const indicator: CSSProperties = {
    width: `${100 / tabs.length}%`,
    transform: `translateX(${index * 100}%)`,
  };

  return (
    <div className="relative grid auto-cols-fr grid-flow-col rounded-md bg-white/5 p-0.5">
      <div className="absolute inset-0.5">
        <div
          className={cn(
            "h-full rounded-[5px] bg-glow/15 ring-1 ring-glow/40 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none",
            !open && "opacity-0",
          )}
          style={indicator}
        />
      </div>
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          ref={hapticTrigger}
          aria-pressed={open && tab === active}
          onClick={() => onChange(tab)}
          className={cn("relative pressable py-1.5 label", open && tab === active && "text-glow")}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}
