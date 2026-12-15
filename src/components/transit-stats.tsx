import { Stat } from "#components/stat";
import { formatDelay } from "#lib/format";
import { lateAfter, vehicleColors } from "#lib/palette";
import type { Train, Vehicle, VehicleKind } from "#lib/types";

interface TransitStatsProps {
  vehicles: Array<Vehicle>;
  trains: Array<Train>;
  // parked: ships. ships: Array<Ship>;
}

export function TransitStats({ vehicles, trains }: TransitStatsProps) {
  const counts = new Map<VehicleKind, number>();

  for (const vehicle of vehicles) {
    counts.set(vehicle.kind, (counts.get(vehicle.kind) ?? 0) + 1);
  }

  const delays = vehicles.flatMap((vehicle) => (vehicle.delay === null ? [] : [vehicle.delay]));
  const late = delays.filter((delay) => delay >= lateAfter).length;
  const onTime =
    delays.length > 0 ? Math.round(((delays.length - late) / delays.length) * 100) : null;
  const estimated = vehicles.filter((vehicle) => vehicle.estimated).length;

  const worst = vehicles
    .filter((vehicle) => vehicle.delay !== null && vehicle.delay >= lateAfter)
    .toSorted((a, b) => (b.delay ?? 0) - (a.delay ?? 0))
    .slice(0, 4);

  return (
    <div className="space-y-3 px-3.5 pb-3.5">
      <div className="grid grid-cols-2 gap-1.5">
        <Stat label="onderweg" value={vehicles.length} />
        <Stat
          label="op tijd"
          value={onTime === null ? "—" : `${onTime}%`}
          tone={onTime !== null && onTime < 80 ? "amber" : "glow"}
        />
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 label">
        {[...counts].map(([kind, count]) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span className="size-1.5" style={{ backgroundColor: vehicleColors[kind] }} />
            {kind} <span className="text-text tabular-nums">{count}</span>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 bg-amber" />
          trein <span className="text-text tabular-nums">{trains.length}</span>
        </li>
        {/* parked: ships
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 bg-rain" />
          schip <span className="text-text tabular-nums">{ships.length}</span>
        </li> */}
        {estimated > 0 && (
          <li className="flex items-center gap-1.5">
            <span className="size-1.5 ring-1 ring-dim" />
            zonder gps <span className="text-text tabular-nums">{estimated}</span>
          </li>
        )}
      </ul>

      {worst.length > 0 && (
        <div>
          <h3 className="label">meeste vertraging</h3>
          <ul className="mt-1.5 space-y-1">
            {worst.map((vehicle) => (
              <li key={vehicle.id} className="flex items-baseline justify-between gap-2">
                <span className="truncate">
                  <span className="font-medium" style={{ color: vehicleColors[vehicle.kind] }}>
                    {vehicle.line}
                  </span>{" "}
                  <span className="text-dim">{vehicle.operator}</span>
                </span>
                <span className="text-alert tabular-nums">{formatDelay(vehicle.delay ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
