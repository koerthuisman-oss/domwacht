import { Stat } from "#components/stat";
import type { Weather } from "#lib/types";

export function WeatherReadout({ weather }: { weather: Weather | null }) {
  if (!weather) {
    return <p className="px-3.5 pb-3.5 text-dim">geen telemetrie</p>;
  }

  return (
    <div className="space-y-2.5 px-3.5 pb-3.5">
      <div className="grid grid-cols-3 gap-1.5">
        <Stat label="temp" value={`${weather.temperature.toFixed(1)}°`} tone="amber" />
        <Stat label="wind" value={`${weather.windBeaufort}${weather.windDirection}`} />
        <Stat label="regen/u" value={weather.rain} />
      </div>
      <p className="leading-snug">
        {weather.description}. voelt als {weather.feelsLike.toFixed(1)}°, luchtvochtigheid{" "}
        {weather.humidity}%
      </p>
      <p className="leading-snug text-pretty text-dim">{weather.forecast}</p>
    </div>
  );
}
