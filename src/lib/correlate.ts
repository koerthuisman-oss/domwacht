import { formatDelay } from "#lib/format";
import { distance } from "#lib/geo";
import { lateAfter } from "#lib/palette";
import type { Aircraft, Incident, NewsItem, RoadEvent, Vehicle } from "#lib/types";
import { positionAt } from "#lib/vehicle-path";

export type LinkKind = "ov" | "weg" | "heli" | "nieuws";

/** something that probably has to do with an incident */
export interface Link {
  kind: LinkKind;
  label: string;
}

interface Context {
  vehicles: Array<Vehicle>;
  roads: Array<RoadEvent>;
  aircraft: Array<Aircraft>;
  news: Array<NewsItem>;
  now: number;
}

const minute = 60_000;

/** incidents older than this have run their course, links would be coincidence */
const maxAge = 90 * minute;
/** a late bus this close to an incident on a street is likely held up by it */
const vehicleRadius = 600;
/** a jam, accident or closure this close to an incident on a street */
const roadRadius = 1000;
/** a helicopter this close to an urgent ambulance call, recently paged */
const heliRadius = 5000;
const heliWindow = 45 * minute;

/**
 * what else is going on around an incident: late buses nearby, trouble on the road, a helicopter
 * overhead, a news story about its street. only for incidents with a place. links by distance
 * need a street, a town is too rough for them. a helicopter only needs the town
 */
export function linksFor(incident: Incident, { vehicles, roads, aircraft, news, now }: Context) {
  const { place } = incident;
  const age = now - incident.time;

  if (!place || age > maxAge) {
    return [];
  }

  const links: Array<Link> = [];
  const onStreet = place.precision === "street";

  if (onStreet) {
    for (const vehicle of vehicles) {
      if (
        vehicle.delay !== null &&
        vehicle.delay >= lateAfter &&
        distance(place, positionAt(vehicle.path, now)) <= vehicleRadius
      ) {
        links.push({ kind: "ov", label: `lijn ${vehicle.line} ${formatDelay(vehicle.delay)}` });
      }
    }

    for (const event of roads) {
      if (
        (event.kind === "ongeval" ||
          event.kind === "file" ||
          event.kind === "obstakel" ||
          event.kind === "afsluiting") &&
        distance(place, event) <= roadRadius
      ) {
        links.push({ kind: "weg", label: event.kind });
      }
    }

    // "Rijnkennemerlaan-Zuid, Utrecht": a story that names the street, after the page went out
    const street = place.name.split(",")[0]?.toLowerCase() ?? "";
    for (const item of news) {
      if (
        street.length > 3 &&
        item.time >= incident.time - 30 * minute &&
        item.title.toLowerCase().includes(street)
      ) {
        links.push({ kind: "nieuws", label: item.source });
      }
    }
  }

  if (incident.discipline === "ambulance" && incident.priority === 1 && age <= heliWindow) {
    for (const plane of aircraft) {
      if (plane.helicopter && distance(place, plane) <= heliRadius) {
        links.push({ kind: "heli", label: plane.trauma ? "traumaheli" : "helikopter" });
      }
    }
  }

  // one chip per kind and label, a jam can be in two feeds
  return [...new Map(links.map((link) => [`${link.kind}:${link.label}`, link])).values()];
}
