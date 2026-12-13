import { BarStrip } from "#components/bar-strip";
import { WeatherReadout } from "#components/weather-readout";
import { useNow } from "#hooks/use-now";
import { formatTime } from "#lib/format";
import { airQualityColor, waterColor } from "#lib/palette";
import type { AirQuality, Energy, WaterLevel, Weather, WeatherWarning } from "#lib/types";
import { cn } from "cn";
import type { ReactNode } from "react";

interface EnvironmentReadoutProps {
  weather: Weather | null;
  warnings: Array<WeatherWarning>;
  airQuality: Array<AirQuality>;
  water: Array<WaterLevel>;
  energy: Energy | null;
}

const warningColors = { geel: "text-amber", oranje: "text-[#ff7a45]", rood: "text-alert" };

const euro = new Intl.NumberFormat("nl", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

/** weather, warnings, air, water and power: the state of the city's surroundings */
export function EnvironmentReadout({
  weather,
  warnings,
  airQuality,
  water,
  energy,
}: EnvironmentReadoutProps) {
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

      <Section title="luchtkwaliteit (lki 1–11)">
        {airQuality.length === 0 ? (
          <p className="text-dim">geen metingen</p>
        ) : (
          <ul className="space-y-1">
            {airQuality.map((station) => (
              <li key={station.id} className="flex items-center gap-2">
                <span
                  className="size-1.5 shrink-0"
                  style={{ backgroundColor: airQualityColor(station.index) }}
                />
                <span className="truncate">{station.name}</span>
                <span className="ml-auto tabular-nums">{station.index}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="waterstand (cm t.o.v. nap)">
        <ul className="space-y-1">
          {water.map((level) => (
            <li key={level.id} className="flex items-center gap-2">
              <span className="size-1.5 shrink-0" style={{ backgroundColor: waterColor }} />
              <span className="truncate">{level.name}</span>
              <span className="ml-auto tabular-nums">{level.level}</span>
            </li>
          ))}
        </ul>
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
          {energy.renewables && (
            <p className="mt-2 text-dim">
              nu {Math.round(energy.renewables.wind * 100)}% wind en{" "}
              {Math.round(energy.renewables.solar * 100)}% zon in de mix
            </p>
          )}
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="px-3.5 pb-1">
      {title && <h3 className="mb-1.5 label">{title}</h3>}
      {children}
    </section>
  );
}
