import { useNow } from "#hooks/use-now";
import { formatClock } from "#lib/format";
import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";

interface TopBarProps {
  threeD: boolean;
  /** the address search, beside the name on a wide screen, under it on a phone */
  search?: ReactNode;
  toggle: () => void;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function TopBar({ threeD, search, toggle, className, style, children }: TopBarProps) {
  const now = useNow();

  return (
    <header
      className={cn(
        "flex flex-wrap items-center gap-2 glass px-3 py-2.5 lg:flex-nowrap lg:gap-x-6 lg:px-4",
        className,
      )}
      style={style}
    >
      <div className="leading-none">
        <h1 className="text-sm font-medium tracking-[0.28em] text-glow uppercase glow">domwacht</h1>
        <p className="mt-1 label">utrecht · operationeel beeld</p>
      </div>
      {search && <div className="order-last w-full lg:order-0 lg:w-60 lg:shrink-0">{search}</div>}
      <div className="flex flex-1 items-center gap-x-6">{children}</div>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={threeD}
        aria-label="3D-kaart Utrecht"
        title={threeD ? "Terug naar de 2D-kaart" : "Verken Utrecht in 3D"}
        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-glow/40 px-2 text-xs font-medium text-glow transition-colors hover:bg-glow/10 aria-pressed:bg-glow aria-pressed:text-void"
      >
        <svg
          aria-hidden="true"
          className="hidden sm:block"
          width="15"
          height="15"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.4"
        >
          <path d="m8 1 6 3.5v7L8 15l-6-3.5v-7L8 1ZM2 4.5 8 8l6-3.5M8 8v7" />
        </svg>
        3D
      </button>
      <time className="text-base font-medium tracking-tight text-amber tabular-nums glow">
        {formatClock(now)}
      </time>
    </header>
  );
}

export function Counter({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="leading-none">
      <div className="label">{label}</div>
      <div className="mt-1 text-sm font-medium tracking-tight tabular-nums">{value}</div>
    </div>
  );
}
