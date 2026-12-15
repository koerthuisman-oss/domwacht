import type { AirQuality } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// the luchtmeetnet stations in the region. the api only gives a station's place one at a time,
// so they are listed here. they rarely move
const stations = [
  { id: "NL10639", name: "Utrecht, Constant Erzeijstraat", lon: 5.12051, lat: 52.06775 },
  { id: "NL10636", name: "Utrecht, Kardinaal de Jongweg", lon: 5.12446, lat: 52.10503 },
  { id: "NL10643", name: "Utrecht, Griftpark", lon: 5.12818, lat: 52.10131 },
  { id: "NL10644", name: "Cabauw, Wielsekade", lon: 4.9233, lat: 51.97449 },
  { id: "NL10641", name: "Breukelen, A2", lon: 4.98744, lat: 52.20153 },
  { id: "NL10633", name: "Zegveld, Oude Meije", lon: 4.83819, lat: 52.13795 },
];

const lkiResponse = v.object({
  data: v.array(v.object({ value: v.number(), timestamp_measured: v.string() })),
});

/** the latest air quality index of each station */
export async function loadAirQuality(): Promise<Array<AirQuality>> {
  const readings = await Promise.allSettled(
    stations.map(async (station) => {
      const response = await fetchOk(
        `https://api.luchtmeetnet.nl/open_api/lki?station_number=${station.id}&order_by=timestamp_measured&order_direction=desc`,
      );
      const [latest] = v.parse(lkiResponse, await response.json()).data;

      if (!latest) {
        throw new Error(`no lki for ${station.id}`);
      }

      const { id, name, lon, lat } = station;
      return {
        id,
        name,
        lon,
        lat,
        index: latest.value,
        measuredAt: Date.parse(latest.timestamp_measured),
      };
    }),
  );

  return readings.flatMap((reading) => (reading.status === "fulfilled" ? [reading.value] : []));
}
