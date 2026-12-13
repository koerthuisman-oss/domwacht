import { formatDelay } from "#lib/format";
import { lateAfter, vehicleColors } from "#lib/palette";
import type { Vehicle, VehicleKind } from "#lib/types";

export function TransitStats({ vehicles }: { vehicles: Array<Vehicle> }) {
  const counts = new Map<VehicleKind, number>();
  for (const vehicle of vehicles) {
    counts.set(vehicle.kind, (counts.get(vehicle.kind) ?? 0) + 1);
  }

  const delays = vehicles.flatMap((vehicle) => (vehicle.delay === null ? [] : [vehicle.delay]));
  const late = delays.filter((delay) => delay >= lateAfter).length;
  const onTime =
    delays.length > 0 ? Math.round(((delays.length - late) / delays.length) * 100) : null;

  const worst = vehicles
    .filter((vehicle) => vehicle.delay !== null && vehicle.delay >= lateAfter)
    .toSorted((a, b) => (b.delay ?? 0) - (a.delay ?? 0))
    .slice(0, 5);

  return (
    <div className="space-y-3 p-3">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="in service" value={vehicles.length} />
        <Stat label="on time" value={onTime === null ? "—" : `${onTime}%`} />
      </div>

      <ul className="flex flex-wrap gap-x-3 gap-y-1 label">
        {[...counts].map(([kind, count]) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-full"
              style={{ backgroundColor: vehicleColors[kind] }}
            />
            {kind} {count}
          </li>
        ))}
      </ul>

      {worst.length > 0 && (
        <div>
          <h3 className="label">most delayed</h3>
          <ul className="mt-1 space-y-0.5">
            {worst.map((vehicle) => (
              <li key={vehicle.id} className="flex justify-between">
                <span>
                  <span style={{ color: vehicleColors[vehicle.kind] }}>{vehicle.line}</span>{" "}
                  <span className="text-dim">{vehicle.operator}</span>
                </span>
                <span className="text-alert">{formatDelay(vehicle.delay ?? 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-line/60 px-2 py-1.5">
      <div className="label">{label}</div>
      <div className="text-xl text-glow tabular-nums glow">{value}</div>
    </div>
  );
}
