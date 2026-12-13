import { CityMap } from "#components/city-map";
import type { MapFocus } from "#components/city-map";
import { IncidentList } from "#components/incident-list";
import { LayerToggles } from "#components/layer-toggles";
import { NewsList } from "#components/news-list";
import { Panel } from "#components/panel";
import { Counter, TopBar } from "#components/top-bar";
import { TransitStats } from "#components/transit-stats";
import { WeatherReadout } from "#components/weather-readout";
import { usePoll } from "#hooks/use-poll";
import {
  fetchAircraft,
  fetchIncidents,
  fetchNews,
  fetchVehicles,
  fetchWeather,
} from "#lib/feeds.functions";
import type { LayerName } from "#lib/map-layers";
import type { Incident, Snapshot } from "#lib/types";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

/** a feed that couldn't load */
const offline = <T,>(data: T): Snapshot<T> => ({ data, updatedAt: 0, failing: true });

export const Route = createFileRoute("/")({
  // the page is all clocks and ages, which would differ between the worker and the browser.
  // only the first data loads on the server
  ssr: "data-only",
  // a feed that is down starts empty, its panel shows the lost link once it polls
  loader: async () => {
    const [vehicles, incidents, news, aircraft, weather] = await Promise.all([
      fetchVehicles().catch(() => offline([])),
      fetchIncidents().catch(() => offline([])),
      fetchNews().catch(() => offline([])),
      fetchAircraft().catch(() => offline([])),
      fetchWeather().catch(() => offline(null)),
    ]);
    return { vehicles, incidents, news, aircraft, weather };
  },
  component: Dashboard,
});

const allLayers: Record<LayerName, boolean> = {
  vehicles: true,
  incidents: true,
  aircraft: true,
  radar: true,
};

function Dashboard() {
  const initial = Route.useLoaderData();

  const vehicles = usePoll(fetchVehicles, 15_000, initial.vehicles);
  const incidents = usePoll(fetchIncidents, 20_000, initial.incidents);
  const news = usePoll(fetchNews, 60_000, initial.news);
  const aircraft = usePoll(fetchAircraft, 10_000, initial.aircraft);
  const weather = usePoll(fetchWeather, 5 * 60_000, initial.weather);

  const [visible, setVisible] = useState(allLayers);
  const [focus, setFocus] = useState<MapFocus | null>(null);

  function focusIncident({ place }: Incident) {
    if (place) {
      setFocus({ lon: place.lon, lat: place.lat, key: Date.now() });
    }
  }

  return (
    <div className="flex h-dvh flex-col">
      <TopBar>
        <Counter label="vehicles" value={vehicles.data.length} />
        <Counter label="p2000 / 60" value={incidents.data.length} />
        <Counter label="aircraft" value={aircraft.data.length} />
        <LayerToggles
          visible={visible}
          onToggle={(layer) => setVisible((current) => ({ ...current, [layer]: !current[layer] }))}
        />
      </TopBar>

      <main className="grid min-h-0 flex-1 grid-rows-[60dvh_auto] gap-2 overflow-y-auto p-2 lg:grid-cols-[22rem_1fr_22rem] lg:grid-rows-1 lg:overflow-hidden">
        <Panel
          title="p2000 // alarmering"
          feed={incidents}
          className="order-2 h-[50dvh] lg:order-1 lg:h-auto"
        >
          <IncidentList incidents={incidents.data} onSelect={focusIncident} />
        </Panel>

        <div className="order-1 min-h-0 border border-line lg:order-2">
          <CityMap
            vehicles={vehicles.data}
            incidents={incidents.data}
            aircraft={aircraft.data}
            visible={visible}
            focus={focus}
          />
        </div>

        <div className="order-3 flex min-h-0 flex-col gap-2">
          <Panel title="ov // telemetrie" feed={vehicles}>
            <TransitStats vehicles={vehicles.data} />
          </Panel>
          <Panel title="weer // de bilt" feed={weather}>
            <WeatherReadout weather={weather.data} />
          </Panel>
          <Panel title="inbox // nieuws" feed={news} className="h-[50dvh] lg:h-auto lg:flex-1">
            <NewsList items={news.data} />
          </Panel>
        </div>
      </main>
    </div>
  );
}
