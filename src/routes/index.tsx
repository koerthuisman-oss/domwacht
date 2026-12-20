import { cn } from "cn";
import { ChevronDownIcon, InfoIcon, XIcon, ArrowUpRightIcon } from "../components/icons";
import { AddressSearch } from "#components/address-search";
import { CityMap } from "#components/city-map";
import type { Focus } from "#components/city-map";
import { CityReadout } from "#components/city-readout";
import { EnvironmentReadout } from "#components/environment-readout";
import { HistoryStrip } from "#components/history-strip";
import { IncidentList } from "#components/incident-list";
import { LayerMenu } from "#components/layer-menu";
import { NewsList } from "#components/news-list";
import { RoadList } from "#components/road-list";
import { SheetTabs, sectionTitle } from "#components/sheet-tabs";
import type { SheetTab } from "#components/sheet-tabs";
import { TopBar } from "#components/top-bar";
import { TransitStats } from "#components/transit-stats";
import { useNow } from "#hooks/use-now";
import { pending, usePoll } from "#hooks/use-poll";
import { linksFor } from "#lib/correlate";
import {
  fetchAircraft,
  fetchEnergy,
  fetchHistory,
  fetchIncidents,
  fetchNews,
  fetchParking,
  fetchRoads,
  fetchTraffic,
  fetchTrains,
  fetchVehicles,
  fetchWarnings,
  fetchWebcams,
  fetchWeather,
} from "#lib/feeds.functions";
import { visibleLayersAtom } from "#lib/visible-layers";
import { layerNames } from "#lib/map-layers";
import type { Address, Energy, Incident, LonLat, Snapshot } from "#lib/types";
import { createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useAtom } from "jotai";
import { useEffect, useRef, useState } from "react";

/** a feed that couldn't load */
const offline = <T,>(data: T): Snapshot<T> => ({ data, updatedAt: 0, failing: true });

export const Route = createFileRoute("/")({
  // the page is all clocks and ages, which would differ between the worker and the browser.
  // only the first data loads on the server
  ssr: "data-only",
  // the feeds you see first load with the page. the rest arrive right after, so a slow one
  // (27 car parks to ask) doesn't hold up the page. a feed that is down starts empty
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

const noEnergy: Energy = { prices: [] };

const minute = 60_000;

function Dashboard() {
  const initial = Route.useLoaderData();
  const now = useNow();

  const vehicles = usePoll(fetchVehicles, 15_000, initial.vehicles);
  const incidents = usePoll(fetchIncidents, 20_000, initial.incidents);
  const news = usePoll(fetchNews, minute, initial.news);
  const aircraft = usePoll(fetchAircraft, 10_000, initial.aircraft);
  const weather = usePoll(fetchWeather, 5 * minute, initial.weather);
  const trains = usePoll(fetchTrains, 20_000, pending([]));
  const history = usePoll(fetchHistory, 5 * minute, pending([]));
  const warnings = usePoll(fetchWarnings, 10 * minute, pending([]));
  const roads = usePoll(fetchRoads, 2 * minute, pending([]));
  const traffic = usePoll(fetchTraffic, minute, pending({}));
  const parking = usePoll(fetchParking, 2 * minute, pending([]));
  const webcams = usePoll(fetchWebcams, 4 * minute, pending([]));
  const energy = usePoll(fetchEnergy, 15 * minute, pending(noEnergy));

  // rows that are there on load came in with the page. only later ones animate in
  const [initialIncidentIds] = useState(
    () => new Set(initial.incidents.data.map((incident) => incident.id)),
  );
  const [initialNewsIds] = useState(() => new Set(initial.news.data.map((item) => item.id)));

  const [visible, setVisible] = useAtom(visibleLayersAtom);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [pin, setPin] = useState<LonLat | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [sheetTab, setSheetTab] = useState<SheetTab>("brand");
  // tapping the active tab again collapses the panel
  const [sheetOpen, setSheetOpen] = useState(true);
  const viewport = useRef<HTMLElement>(null);

  const selected = incidents.data.find((item) => item.id === selectedId);
  // Police, rescue and other map markers have no dedicated tab.
  const detail =
    selected && selected.discipline !== "brandweer" && selected.discipline !== "ambulance"
      ? selected
      : null;

  const pickSheetTab = (tab: SheetTab) => {
    if (detail) {
      setSelectedId(null);
    }
    setSheetOpen(!sheetOpen || !!detail || tab !== sheetTab);
    setSheetTab(tab);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        setSelectedId(null);
      }
    };

    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, []);

  const context = {
    vehicles: vehicles.data,
    roads: roads.data,
    aircraft: aircraft.data,
    news: news.data,
    now,
  };

  const links = new Map(
    incidents.data.map((incident) => [incident.id, linksFor(incident, context)]),
  );

  function pickFromList(incident: Incident) {
    setSelectedId(incident.id);

    if (incident.place) {
      setFocus({ lon: incident.place.lon, lat: incident.place.lat });
    }
  }

  // picked on the map: the list shows it, on a phone by switching to its tab
  function pickOnMap(id: string | null) {
    setSelectedId(id);

    if (id) {
      setSheetOpen(true);
      const kind = incidents.data.find((item) => item.id === id)?.discipline;
      if (kind === "brandweer") {
        setSheetTab("brand");
      }
      if (kind === "ambulance") {
        setSheetTab("zorg");
      }
    }
  }

  const flyTo = (place: LonLat) => setFocus({ lon: place.lon, lat: place.lat });

  // an address is a front door with the street around it, a street a few blocks, a town the whole
  // of it. closer than 17 the camera stands between the 3d buildings and turning it is no use
  const searchZoom = { adres: 17, weg: 16.5, woonplaats: 13 } satisfies Record<
    Address["kind"],
    number
  >;

  function showAddress(address: Address) {
    setFocus({ lon: address.lon, lat: address.lat, zoom: searchZoom[address.kind] });
    setPin({ lon: address.lon, lat: address.lat });
  }

  const discipline = sheetTab === "zorg" ? "ambulance" : "brandweer";
  const log = (
    <IncidentList
      incidents={
        detail ? [detail] : incidents.data.filter((item) => item.discipline === discipline)
      }
      initialIds={initialIncidentIds}
      selectedId={selectedId}
      onSelect={pickFromList}
      links={links}
    />
  );
  const layerMenu = (
    <LayerMenu
      visible={visible}
      onToggle={(layer) => setVisible((current) => ({ ...current, [layer]: !current[layer] }))}
      onSolo={(layer) =>
        setVisible((current) => {
          // already the only one shown: then everything but it
          const alone = layerNames.every((name) => current[name] === (name === layer));
          const next = { ...current };

          for (const name of layerNames) {
            next[name] = alone ? name !== layer : name === layer;
          }

          return next;
        })
      }
    />
  );

  const views = {
    brand: log,
    zorg: log,
    historie: <HistoryStrip incidents={history.data} />,
    ov: <TransitStats vehicles={vehicles.data} trains={trains.data} />,
    weg: <RoadList events={roads.data} onSelect={flyTo} />,
    weer: (
      <EnvironmentReadout weather={weather.data} warnings={warnings.data} energy={energy.data} />
    ),
    stad: <CityReadout parking={parking.data} onSelect={flyTo} />,

    nieuws: <NewsList items={news.data} initialIds={initialNewsIds} />,
    lagen: layerMenu,
  } satisfies Record<SheetTab, ReactNode>;

  return (
    <div
      className={cn(
        // the map fills the screen under a grid of floating panels
        "grid h-dvh grid-cols-[minmax(0,1fr)] gap-2 overflow-clip lg:grid-rows-[auto_minmax(0,1fr)]",
        "pt-[max(8px,env(safe-area-inset-top))] pr-[max(8px,env(safe-area-inset-right))] pb-[max(8px,env(safe-area-inset-bottom))] pl-[max(8px,env(safe-area-inset-left))]",
        // folding resizes the panel's track, so the map grows into the space it leaves
        sheetOpen
          ? "grid-rows-[auto_minmax(0,1fr)_min(37dvh,410px)_auto] lg:grid-cols-[76px_clamp(310px,26vw,390px)_minmax(0,1fr)]"
          : "grid-rows-[auto_minmax(0,1fr)_0px_auto] lg:grid-cols-[76px_0px_minmax(0,1fr)]",
        "motion-safe:transition-[grid-template-columns,grid-template-rows] motion-safe:duration-360 motion-safe:ease-out",
        "[&_button]:touch-manipulation [&_button:enabled]:cursor-pointer",
        "**:focus-visible:outline-2 **:focus-visible:-outline-offset-2 **:focus-visible:outline-glow",
      )}
    >
      <CityMap
        vehicles={vehicles.data}
        trains={trains.data}
        incidents={incidents.data}
        history={history.data}
        aircraft={aircraft.data}
        roads={roads.data}
        traffic={traffic.data}
        parking={parking.data}
        webcams={webcams.data}
        visible={visible}
        focus={focus}
        pin={pin}
        selectedId={selectedId}
        onSelectIncident={pickOnMap}
        viewport={viewport}
        className="fixed inset-0 z-0"
      />
      <TopBar
        search={
          <AddressSearch onSelect={showAddress} onClear={() => setPin(null)} className="w-full" />
        }
      >
        <Credits />
      </TopBar>
      <SheetTabs active={sheetTab} open={!detail && sheetOpen} onChange={pickSheetTab} />
      {/* the free part of the screen, which the camera centers in */}
      <main
        ref={viewport}
        className={cn(
          "pointer-events-none relative z-1 row-start-2 motion-safe:transition-[margin] motion-safe:duration-360 motion-safe:ease-out lg:col-start-3",
          // the empty column still has a gap after it, so the map takes it back
          !sheetOpen && "-mb-2 lg:mb-0 lg:-ml-2",
        )}
      />
      <aside
        id="logbook"
        aria-label="Logboek"
        className={cn(
          "relative z-1 row-start-3 flex min-h-0 flex-col overflow-clip bg-panel/75 shadow-[0_6px_24px_#0006] contrast-more:bg-[#010405] lg:col-start-2 lg:row-start-2 [@media(prefers-reduced-transparency:reduce)]:bg-panel",
          "[animation-delay:120ms] motion-safe:animate-enter-bottom lg:motion-safe:animate-enter-left",
          // the content keeps its width and gets clipped, instead of reflowing as the column shrinks
          "lg:*:min-w-[clamp(310px,26vw,390px)]",
          sheetOpen
            ? "[transition:opacity_240ms_ease,visibility_0s]"
            : "invisible opacity-0 [transition:opacity_160ms_ease,visibility_0s_360ms]",
        )}
      >
        <header className="flex h-12 flex-none items-center gap-3 border-b border-line pr-3 pl-4">
          <h2 className="mr-auto min-w-0 truncate text-lg leading-[1.14] font-medium tracking-[-0.045em]">
            {detail ? "Melding" : (sectionTitle(sheetTab) ?? "")}
          </h2>
          <button
            type="button"
            className="grid size-10.5 place-items-center lg:hidden"
            aria-label="Inklappen"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(false)}
          >
            <ChevronDownIcon width={20} height={20} />
          </button>
        </header>
        <div
          key={detail?.id ?? sheetTab}
          inert={!sheetOpen}
          className="min-h-0 flex-1 scrollbar-thin [scrollbar-color:var(--color-faint)_transparent] overflow-auto overscroll-contain px-1 pt-2.5 pb-4 wrap-anywhere motion-safe:animate-settle"
        >
          {detail ? log : views[sheetTab]}
        </div>
      </aside>
    </div>
  );
}

const sources = [
  ["Kaart", "OpenFreeMap", "https://openfreemap.org/"],
  ["Kaart", "© OpenMapTiles"],
  ["Kaart", "© OpenStreetMap", "https://www.openstreetmap.org/copyright"],
  ["Utrecht 3D", "Robau en databronnen", "/utrecht/credits.txt"],
  ["Luchtfoto", "PDOK"],
  ["Radar", "RainViewer"],
  ["OV", "OVapi"],
  ["Weg", "NDW"],
  ["Waarschuwingen", "MeteoAlarm"],
  ["Stroom", "EnergyZero"],
  ["Fiets", "VeiligStallen"],
  ["Camera", "Gemeente Utrecht"],
  ["Webcams", "Windy.com", "https://www.windy.com/webcams"],
];

function Credits() {
  return (
    <>
      <button
        type="button"
        popoverTarget="credits"
        aria-label="Credits"
        title="Credits"
        className="grid size-11 place-items-center text-dim transition-[background-color,color,transform] duration-150 ease-out hover:bg-glow/8 hover:text-glow motion-safe:active:scale-96"
      >
        <InfoIcon width={18} height={18} aria-hidden="true" />
      </button>
      <section
        id="credits"
        popover="auto"
        aria-labelledby="credits-title"
        className="pointer-events-auto fixed inset-0 m-auto max-h-[85dvh] w-[min(24rem,94vw)] overflow-y-auto overscroll-contain bg-panel/95 p-4 text-text shadow-lg"
      >
        <header className="mb-2 flex items-center justify-between">
          <h2 id="credits-title" className="text-[0.625rem] tracking-[0.08em] text-glow uppercase">
            Credits // databronnen
          </h2>
          <button
            type="button"
            popoverTarget="credits"
            popoverTargetAction="hide"
            aria-label="Sluiten"
            className="size-8 text-lg hover:bg-white/10"
          >
            <XIcon width={16} height={16} className="mx-auto" aria-hidden="true" />
          </button>
        </header>
        <dl className="text-xs">
          {sources.map(([label, name, url]) => (
            <div
              key={name}
              className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-2"
            >
              <dt className="text-faint">{label}</dt>
              <dd className="text-right">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4 hover:text-glow"
                  >
                    {name}{" "}
                    <ArrowUpRightIcon
                      width={13}
                      height={13}
                      className="inline"
                      aria-hidden="true"
                    />
                  </a>
                ) : (
                  name
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
