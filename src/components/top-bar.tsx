import { useNow } from "#hooks/use-now";
import { formatClock } from "#lib/format";
import type { ReactNode } from "react";

export function TopBar({ children }: { children: ReactNode }) {
  const now = useNow();

  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-4 py-2">
      <h1 className="text-sm font-bold tracking-[0.3em] text-glow uppercase glow">
        domwacht <span className="text-dim">{"// utrecht"}</span>
      </h1>
      <div className="flex flex-1 flex-wrap items-center gap-x-6 gap-y-1">{children}</div>
      <time className="text-sm text-amber tabular-nums glow">{formatClock(now)}</time>
    </header>
  );
}

export function Counter({ label, value }: { label: string; value: number }) {
  return (
    <span className="label">
      {label} <span className="text-text tabular-nums">{value}</span>
    </span>
  );
}
