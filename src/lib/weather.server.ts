import type { Weather } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// the knmi station in de bilt, just east of the city
const stationId = 6260;

const stationMeasurement = v.object({
  stationname: v.string(),
  weatherdescription: v.string(),
  temperature: v.number(),
  feeltemperature: v.number(),
  humidity: v.number(),
  windspeedBft: v.number(),
  winddirection: v.string(),
  rainFallLastHour: v.number(),
});

// stations that are down miss their measurements, so only the one in de bilt is checked
const buienradarFeed = v.object({
  actual: v.object({
    stationmeasurements: v.array(v.looseObject({ stationid: v.number() })),
  }),
  forecast: v.object({ shortterm: v.object({ forecast: v.string() }) }),
});

export async function loadWeather(): Promise<Weather | null> {
  const response = await fetchOk("https://data.buienradar.nl/2.0/feed/json");
  const { actual, forecast } = v.parse(buienradarFeed, await response.json());

  const measurements = actual.stationmeasurements.find(({ stationid }) => stationid === stationId);
  const parsed = v.safeParse(stationMeasurement, measurements);

  if (!parsed.success) {
    return null;
  }

  const station = parsed.output;

  return {
    station: station.stationname.replace(/^Meetstation /, ""),
    description: station.weatherdescription,
    temperature: station.temperature,
    feelsLike: station.feeltemperature,
    humidity: station.humidity,
    windBeaufort: station.windspeedBft,
    windDirection: station.winddirection,
    rain: station.rainFallLastHour,
    forecast: forecast.shortterm.forecast,
  };
}
