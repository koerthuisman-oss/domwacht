import { cn } from "cn";
import { useState } from "react";

interface Bar {
  label: string;
  value: number;
}

interface BarStripProps {
  bars: Array<Bar>;
  /** the bar for now, drawn in amber */
  current?: number;
  format: (value: number) => string;
  /** what the bars are, for screen readers and the table view */
  title: string;
}

/**
 * one series as thin bars, with the value of the bar under the pointer in a readout above it,
 * instead of a number on every bar. the table under it is for screen readers
 */
export function BarStrip({ bars, current, format, title }: BarStripProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const max = Math.max(...bars.map((bar) => bar.value), 0) || 1;
  const shown = bars[hovered ?? current ?? bars.length - 1];

  return (
    <figure>
      <figcaption className="flex justify-between text-[0.625rem] tracking-[0.08em] text-dim uppercase">
        <span>{title}</span>
        {shown && (
          <span className="text-text tabular-nums">
            {`${shown.label} · ${format(shown.value)}`}
          </span>
        )}
      </figcaption>
      <div
        className="mt-1.5 flex h-12 items-end gap-0.5"
        onPointerLeave={() => setHovered(null)}
        aria-hidden
      >
        {bars.map((bar, index) => (
          // the column is the hit target, taller than its bar
          <div
            key={bar.label}
            className="flex h-full flex-1 items-end"
            onPointerEnter={() => setHovered(index)}
          >
            <div
              className={cn(
                "w-full transition-colors duration-150",
                index === current ? "bg-amber" : "bg-glow/45",
                hovered === index && "bg-glow",
              )}
              style={{ height: `${Math.max((bar.value / max) * 100, bar.value > 0 ? 6 : 2)}%` }}
            />
          </div>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {bars.map((bar) => (
            <tr key={bar.label}>
              <th>{bar.label}</th>
              <td>{format(bar.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
