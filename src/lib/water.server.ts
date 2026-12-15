import type { WaterLevel } from "#lib/types";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// rijkswaterstaat stations on the lek, the vecht and the amsterdam-rijnkanaal around the city
const stations = [
  "hagestein.boven",
  "culemborg",
  "amerongen.boven",
  "maarssen.kanaal",
  "nieuwegein.lekkanaal",
];

const url =
  "https://ddapi20-waterwebservices.rijkswaterstaat.nl/ONLINEWAARNEMINGENSERVICES/OphalenLaatsteWaarnemingen";

// every station has several series, old ones included, so the newest measurement wins
const response = v.object({
  WaarnemingenLijst: v.array(
    v.object({
      Locatie: v.object({ Code: v.string(), Naam: v.string(), Lat: v.number(), Lon: v.number() }),
      MetingenLijst: v.array(
        v.object({
          Meetwaarde: v.object({ Waarde_Numeriek: v.number() }),
          Tijdstip: v.string(),
        }),
      ),
    }),
  ),
});

/** the water level at each station, in cm above nap */
export async function loadWaterLevels(): Promise<Array<WaterLevel>> {
  const result = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "domwacht" },
    body: JSON.stringify({
      LocatieLijst: stations.map((Code) => ({ Code })),
      AquoPlusWaarnemingMetadataLijst: [
        { AquoMetadata: { Compartiment: { Code: "OW" }, Grootheid: { Code: "WATHTE" } } },
      ],
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!result.ok) {
    throw new Error(`rijkswaterstaat answered ${result.status}`);
  }

  const latest = new Map<string, WaterLevel>();

  for (const series of v.parse(response, await result.json()).WaarnemingenLijst) {
    for (const measurement of series.MetingenLijst) {
      const measuredAt = Date.parse(measurement.Tijdstip);
      const current = latest.get(series.Locatie.Code);

      if (!current || measuredAt > current.measuredAt) {
        latest.set(series.Locatie.Code, {
          id: series.Locatie.Code,
          name: series.Locatie.Naam,
          lon: series.Locatie.Lon,
          lat: series.Locatie.Lat,
          level: measurement.Meetwaarde.Waarde_Numeriek,
          measuredAt,
        });
      }
    }
  }

  return [...latest.values()];
}
