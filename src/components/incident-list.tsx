import { useNow } from "#hooks/use-now";
import { formatAge, formatTime } from "#lib/format";
import { disciplineColors } from "#lib/palette";
import type { Incident } from "#lib/types";

interface IncidentListProps {
  incidents: Array<Incident>;
  onSelect: (incident: Incident) => void;
}

export function IncidentList({ incidents, onSelect }: IncidentListProps) {
  const now = useNow();

  return (
    <ol className="divide-y divide-line/60">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <button
            type="button"
            disabled={!incident.place}
            onClick={() => onSelect(incident)}
            className="w-full px-3 py-2 text-left not-disabled:hover:bg-glow/5"
          >
            <div className="flex items-center gap-2 label">
              <span
                className="size-2 shrink-0"
                style={{ backgroundColor: disciplineColors[incident.discipline] }}
              />
              <span style={{ color: disciplineColors[incident.discipline] }}>
                {incident.discipline}
              </span>
              {incident.priority === 1 && <span className="text-alert glow">prio 1</span>}
              <span className="ml-auto">
                {formatTime(incident.time)} · {formatAge(incident.time, now)}
              </span>
            </div>
            <p className="mt-1 leading-snug">{incident.message}</p>
            <p className="mt-0.5 text-dim">
              {incident.place
                ? `⌖ ${incident.place.name}${incident.place.precision === "town" ? " (town)" : ""}`
                : "⌖ no fix"}
            </p>
          </button>
        </li>
      ))}
    </ol>
  );
}
