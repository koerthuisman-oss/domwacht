import { Stat } from "#components/transit-stats";
import type { Weather } from "#lib/types";

export function WeatherReadout({ weather }: { weather: Weather | null }) {
  if (!weather) {
    return <p className="p-3 text-dim">no telemetry</p>;
  }

  return (
    <div className="space-y-3 p-3">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="temp" value={`${weather.temperature.toFixed(1)}°`} />
        <Stat label="wind" value={`${weather.windBeaufort} ${weather.windDirection}`} />
        <Stat label="rain/h" value={`${weather.rain}mm`} />
      </div>
      <p>
        {weather.description}. feels like {weather.feelsLike.toFixed(1)}°, humidity{" "}
        {weather.humidity}%
      </p>
      <p className="text-dim">{weather.forecast}</p>
      <p className="label">station {weather.station}</p>
    </div>
  );
}
