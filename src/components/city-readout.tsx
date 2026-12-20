import { occupancyColor } from "#lib/palette";
import type { LonLat, Parking } from "#lib/types";
import { hapticTrigger } from "ios-haptics";

interface CityReadoutProps {
  parking: Array<Parking>;
  onSelect: (place: LonLat) => void;
}

/** how full a parking is, from 0 to 1 */
const fullness = (place: Parking) => 1 - place.free / place.capacity;

/** where there's room to park, bikes and cars, the fullest first */
export function CityReadout({ parking, onSelect }: CityReadoutProps) {
  const bikes = parking
    .filter((place) => place.kind === "fiets")
    .toSorted((a, b) => fullness(b) - fullness(a));
  const cars = parking
    .filter((place) => place.kind === "auto")
    .toSorted((a, b) => fullness(b) - fullness(a));

  return (
    <div className="space-y-4 px-1.5 pb-3">
      <ParkingGroup title="fietsenstallingen" places={bikes} onSelect={onSelect} />
      <ParkingGroup title="parkeergarages" places={cars} onSelect={onSelect} />
    </div>
  );
}

interface ParkingGroupProps {
  title: string;
  places: Array<Parking>;
  onSelect: (place: LonLat) => void;
}

function ParkingGroup({ title, places, onSelect }: ParkingGroupProps) {
  return (
    <section>
      <h3 className="mb-1 px-2 text-[0.625rem] tracking-[0.08em] text-dim uppercase">{title}</h3>
      {places.length === 0 ? (
        <p className="px-2 text-dim">geen data</p>
      ) : (
        <ul>
          {places.map((place) => {
            const color = occupancyColor(place.free, place.capacity);
            const used = Math.round((1 - place.free / place.capacity) * 100);

            return (
              <li key={place.id}>
                <button
                  type="button"
                  ref={hapticTrigger}
                  onClick={() => onSelect(place)}
                  className="w-full cursor-pointer px-2 py-1.5 text-left transition-[transform,background-color,opacity] duration-150 ease-out hover:bg-white/5 active:scale-[0.985]"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="truncate">{place.name}</span>
                    <span className="ml-auto shrink-0 text-dim tabular-nums">
                      <span className="text-text">{place.free}</span> / {place.capacity} vrij
                    </span>
                  </div>
                  {/* how full it is, a bar that fills from the left */}
                  <div className="mt-1 h-1 overflow-hidden bg-white/8">
                    <div
                      className="h-full origin-left"
                      style={{ backgroundColor: color, transform: `scaleX(${used / 100})` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
