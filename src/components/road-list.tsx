import { formatTime } from "#lib/format";
import { roadColors } from "#lib/palette";
import type { LonLat, RoadEvent, RoadEventKind } from "#lib/types";
import { hapticTrigger } from "ios-haptics";

// the most disruptive first
const order: Array<RoadEventKind> = [
  "ongeval",
  "file",
  "obstakel",
  "afsluiting",
  "brug",
  "werk",
  "overig",
];

interface RoadListProps {
  events: Array<RoadEvent>;
  onSelect: (place: LonLat) => void;
}

export function RoadList({ events, onSelect }: RoadListProps) {
  if (events.length === 0) {
    return <p className="px-3.5 py-6 text-dim">rustig op de weg</p>;
  }

  const sorted = events.toSorted((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));

  return (
    <ol className="px-1.5 pb-3">
      {sorted.map((event) => (
        <li key={event.id}>
          <button
            type="button"
            ref={hapticTrigger}
            onClick={() => onSelect(event)}
            className="w-full cursor-pointer p-2 text-left transition-[transform,background-color,opacity] duration-150 ease-out hover:bg-white/5 active:scale-[0.985]"
          >
            <div className="flex items-center gap-2 text-[0.625rem] tracking-[0.08em] text-dim uppercase">
              <span
                className="size-1.5 shrink-0"
                style={{ backgroundColor: roadColors[event.kind] }}
              />
              <span style={{ color: roadColors[event.kind] }}>{event.kind}</span>
              <span className="ml-auto tabular-nums">
                {event.kind === "brug" && event.start !== null
                  ? `open ${formatTime(event.start)}`
                  : event.end === null
                    ? "tot nader order"
                    : `tot ${formatTime(event.end)}`}
              </span>
            </div>
            <p className="mt-1 leading-snug text-pretty">{event.description}</p>
          </button>
        </li>
      ))}
    </ol>
  );
}
