import { inRegion } from "#lib/region";
import type { Parking } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// veiligstallen (crow-fietsberaad) has every bicycle parking in utrecht, 3500 is its city code
const bikeUrl = "https://remote.veiligstallen.nl/rest/v3/citycodes/3500/locations/";
// the national parking data of the p-route signs, which has the utrecht car parks
const carUrl = "https://opendata.technolution.nl/opendata/parkingdata/v1";

/** bike racks are left out, only garages with this many places count */
const minBikeCapacity = 100;

// some locations miss fields, so each one is checked on its own
const bikeLocation = v.looseObject({
  name: v.string(),
  lat: v.string(),
  long: v.string(),
  occupied: v.number(),
  free: v.number(),
  capacity: v.optional(v.nullable(v.number())),
});

const carFacilities = v.object({
  parkingFacilities: v.array(
    v.object({
      identifier: v.string(),
      name: v.string(),
      dynamicDataUrl: v.optional(v.string()),
      locationForDisplay: v.optional(v.object({ latitude: v.number(), longitude: v.number() })),
    }),
  ),
});

const carStatus = v.object({
  parkingFacilityDynamicInformation: v.object({
    facilityActualStatus: v.object({
      parkingCapacity: v.number(),
      vacantSpaces: v.number(),
    }),
  }),
});

async function loadBikeParkings(): Promise<Array<Parking>> {
  // veiligstallen takes 15 seconds or more to answer
  const response = await fetchOk(bikeUrl, 30_000);
  const locations = v.parse(v.array(v.unknown()), await response.json());

  return locations.flatMap((item) => {
    const parsed = v.safeParse(bikeLocation, item);
    if (!parsed.success) {
      return [];
    }

    const { name, occupied, free } = parsed.output;
    // pop-up parkings have no capacity, full ones then report 0 free
    const capacity = parsed.output.capacity ?? occupied + free;

    if (capacity < minBikeCapacity) {
      return [];
    }

    return [
      {
        id: `fiets:${name}`,
        name: name.trim().replace(/^Utrecht /, ""),
        kind: "fiets" as const,
        lon: Number(parsed.output.long),
        lat: Number(parsed.output.lat),
        capacity,
        free,
      },
    ];
  });
}

/**
 * the names are two parts: "Jaarbeurs P3 - Jaarbeurs P3", "Hoog Catharijne P6 - Hoog Catharijne
 * P6 (Rijnkade)", "P1 - Duivenweide". one part when it says it all, both when they differ
 */
function carParkName(name: string) {
  const [first = name, second = ""] = name.split(" - ");
  if (second.includes(first)) {
    return second;
  }
  return first.includes(second) ? first : `${first} ${second}`;
}

async function loadCarParks(): Promise<Array<Parking>> {
  const response = await fetchOk(carUrl);
  const facilities = v
    .parse(carFacilities, await response.json())
    .parkingFacilities.flatMap(({ identifier, name, dynamicDataUrl, locationForDisplay }) =>
      dynamicDataUrl &&
      locationForDisplay &&
      inRegion(locationForDisplay.longitude, locationForDisplay.latitude)
        ? [{ identifier, name, dynamicDataUrl, place: locationForDisplay }]
        : [],
    );

  const parks = await Promise.allSettled(
    facilities.map(async ({ identifier, name, dynamicDataUrl, place }): Promise<Parking> => {
      const status = v.parse(carStatus, await (await fetchOk(dynamicDataUrl)).json())
        .parkingFacilityDynamicInformation.facilityActualStatus;

      return {
        id: `auto:${identifier}`,
        name: carParkName(name),
        kind: "auto",
        lon: place.longitude,
        lat: place.latitude,
        capacity: status.parkingCapacity,
        free: status.vacantSpaces,
      };
    }),
  );

  // a few car parks report no capacity, so there is nothing to show for them
  return parks.flatMap((park) =>
    park.status === "fulfilled" && park.value.capacity > 0 ? [park.value] : [],
  );
}

/** the bicycle garages and car parks in the region, with their free places */
export async function loadParking() {
  const [bikes, cars] = await Promise.allSettled([loadBikeParkings(), loadCarParks()]);
  const all = [bikes, cars].flatMap((result) =>
    result.status === "fulfilled" ? result.value : [],
  );

  if (all.length === 0) {
    throw new Error("no parking data");
  }

  return all;
}
