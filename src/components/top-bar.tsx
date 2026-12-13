import { useNow } from "#hooks/use-now";
import { formatClock } from "#lib/format";
import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";

interface TopBarProps {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function TopBar({ className, style, children }: TopBarProps) {
  const now = useNow();

  return (
    <header className={cn("flex items-center gap-x-6 glass px-4 py-2.5", className)} style={style}>
      <div className="leading-none">
        <h1 className="text-sm font-medium tracking-[0.28em] text-glow uppercase glow">domwacht</h1>
        <p className="mt-1 label">utrecht · operationeel beeld</p>
      </div>
      <div className="flex flex-1 items-center gap-x-6">{children}</div>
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
