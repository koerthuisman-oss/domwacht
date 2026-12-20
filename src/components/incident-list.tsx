import { useNow } from "#hooks/use-now";
import type { Link, LinkKind } from "#lib/correlate";
import { formatAge, formatTime } from "#lib/format";
import { disciplineColors } from "#lib/palette";
import type { Incident } from "#lib/types";
import { hapticTrigger } from "ios-haptics";
import { cn } from "cn";
import { useEffect, useRef } from "react";

interface IncidentListProps {
  incidents: Array<Incident>;
  /** incidents that were there when the page loaded. the others arrive while you watch */
  initialIds: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (incident: Incident) => void;
  /** what else goes on around each incident, by incident id */
  links: ReadonlyMap<string, Array<Link>>;
}

const hour = 3_600_000;

const linkColors: Record<LinkKind, string> = {
  ov: "text-glow ring-glow/40",
  weg: "text-amber ring-amber/40",
  heli: "text-alert ring-alert/40",
  nieuws: "text-text ring-white/25",
};

export function IncidentList({
  incidents,
  initialIds,
  selectedId,
  onSelect,
  links,
}: IncidentListProps) {
  const list = useRef<HTMLOListElement>(null);
  const now = useNow();

  // an incident picked on the map scrolls into view here, so you see which row it is
  useEffect(() => {
    const row = list.current?.querySelector(`[data-id="${CSS.escape(selectedId ?? "")}"]`);
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    row?.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }, [selectedId]);

  if (incidents.length === 0) {
    return <p className="px-3.5 py-6 text-dim">geen meldingen</p>;
  }

  return (
    <ol ref={list} className="grid gap-2 px-2">
      {incidents.map((incident) => {
        const color = disciplineColors[incident.discipline];
        const selected = incident.id === selectedId;
        // after an hour an incident is history, it steps back like on the map
        const old = now - incident.time > hour;

        return (
          <li
            key={incident.id}
            data-id={incident.id}
            className={cn(
              !initialIds.has(incident.id) &&
                "grid grid-rows-[1fr] transition-[grid-template-rows,opacity,background-color] duration-[320ms,240ms,1800ms] ease-out *:min-h-0 *:overflow-hidden motion-reduce:transition-[opacity,background-color] motion-reduce:duration-[200ms,1800ms] starting:grid-rows-[0fr] starting:bg-glow/15 starting:opacity-0",
            )}
          >
            <div>
              <button
                type="button"
                ref={incident.place ? hapticTrigger : undefined}
                style={{ borderLeftColor: color }}
                aria-current={selected}
                disabled={!incident.place}
                onClick={() => onSelect(incident)}
                className={cn(
                  "w-full cursor-pointer border-l-2 bg-white/4 p-3 text-left wrap-anywhere transition-[transform,background-color,opacity] duration-150 ease-out not-disabled:hover:bg-white/8 active:scale-[0.985] disabled:cursor-default",
                  old && !selected && "opacity-80 hover:opacity-100",
                  selected && "bg-glow/12 shadow-[inset_2px_0] shadow-glow",
                )}
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.625rem] tracking-[0.08em] text-dim uppercase">
                  <span className="text-dim">{incident.discipline}</span>
                  {incident.priority === 1 && <span className="text-alert">prio 1</span>}
                  <span className="ml-auto tabular-nums">
                    {`${formatTime(incident.time)} · ${formatAge(incident.time, now)}`}
                  </span>
                </div>
                <p className="my-1 text-[0.9375rem] leading-snug font-medium text-pretty">
                  {incident.message}
                </p>
                <p className="text-xs text-dim">
                  {incident.place?.name ?? "geen locatie"}
                  {incident.place?.precision === "town" && " · ongeveer"}
                </p>
                {(links.get(incident.id)?.length ?? 0) > 0 && (
                  <ul className="mt-1.5 flex flex-wrap gap-1">
                    {links.get(incident.id)?.map((link) => (
                      <li
                        key={`${link.kind}:${link.label}`}
                        className={cn(
                          "px-1.5 py-0.5 text-[0.625rem] tracking-[0.08em] text-dim uppercase ring-1",
                          linkColors[link.kind],
                        )}
                      >
                        {link.kind} · {link.label}
                      </li>
                    ))}
                  </ul>
                )}
              </button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
