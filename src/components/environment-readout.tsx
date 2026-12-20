import { BarStrip } from "#components/bar-strip";
import { WeatherReadout } from "#components/weather-readout";
import { useNow } from "#hooks/use-now";
import { formatTime } from "#lib/format";
import type { Energy, Weather, WeatherWarning } from "#lib/types";
import { cn } from "cn";
import type { ReactNode } from "react";

interface EnvironmentReadoutProps {
  weather: Weather | null;
  warnings: Array<WeatherWarning>;
  energy: Energy | null;
}

const warningColors = { geel: "text-amber", oranje: "text-[#ff7a45]", rood: "text-alert" };

const euro = new Intl.NumberFormat("nl", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

/** weather, warnings and power: the state of the city's surroundings */
export function EnvironmentReadout({ weather, warnings, energy }: EnvironmentReadoutProps) {
  const now = useNow();
  const here = warnings.filter((warning) => warning.area === "Utrecht");
  const elsewhere = warnings.length - here.length;
  const hour = new Date(now).getHours();

  return (
    <div className="space-y-4">
      <WeatherReadout weather={weather} />

      <Section title="waarschuwingen">
        {here.length === 0 ? (
          <p className="text-dim">
            geen voor utrecht{elsewhere > 0 && ` · ${elsewhere} elders in het land`}
          </p>
        ) : (
          <ul className="space-y-1">
            {here.map((warning) => (
              <li key={warning.id} className="flex justify-between gap-2">
                <span className={cn("font-medium", warningColors[warning.level])}>
                  code {warning.level} · {warning.event}
                </span>
                <span className="text-dim tabular-nums">tot {formatTime(warning.end)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {energy && energy.prices.length > 0 && (
        <Section>
          <BarStrip
            title="stroomprijs vandaag, per kwh"
            bars={energy.prices.map(({ hour: at, price }) => ({
              label: `${String(at).padStart(2, "0")}:00`,
              value: price,
            }))}
            current={energy.prices.findIndex((price) => price.hour === hour)}
            format={(value) => euro.format(value)}
          />
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="px-3.5 pb-1">
      {title && (
        <h3 className="mb-1.5 text-[0.625rem] tracking-[0.08em] text-dim uppercase">{title}</h3>
      )}
      {children}
    </section>
  );
}
