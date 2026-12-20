import { BarStrip } from "#components/bar-strip";
import { useNow } from "#hooks/use-now";
import { disciplineColors } from "#lib/palette";
import type { Discipline, PastIncident } from "#lib/types";

const hour = 3_600_000;

/** the p2000 pages of the last day per hour, and of the last week per discipline */
export function HistoryStrip({ incidents }: { incidents: Array<PastIncident> }) {
  const now = useNow();
  const thisHour = Math.floor(now / hour);

  const bars = Array.from({ length: 24 }, (_, index) => {
    const start = (thisHour - 23 + index) * hour;
    return {
      label: `${new Date(start).getHours().toString().padStart(2, "0")}:00`,
      value: incidents.filter(({ time }) => time >= start && time < start + hour).length,
    };
  });

  const perDiscipline = new Map<Discipline, number>();

  for (const { discipline } of incidents) {
    perDiscipline.set(discipline, (perDiscipline.get(discipline) ?? 0) + 1);
  }

  return (
    <div className="space-y-2.5 px-3.5 pb-3.5">
      <BarStrip
        title="meldingen per uur, 24u"
        bars={bars}
        current={23}
        format={(value) => `${value}`}
      />
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[0.625rem] tracking-[0.08em] text-dim uppercase">
        <li>7 dagen</li>
        {[...perDiscipline].map(([discipline, count]) => (
          <li key={discipline} className="flex items-center gap-1.5">
            <span className="size-1.5" style={{ backgroundColor: disciplineColors[discipline] }} />
            {discipline} <span className="text-text tabular-nums">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
