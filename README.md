# domwacht

a live operations picture of utrecht: public transport, emergency services, aircraft, rain and news
on one map

## data sources

without a key:

- [ovapi](https://gtfs.ovapi.nl): gtfs-realtime vehicle positions and delays of all dutch public
  transport. a vehicle without gps is placed between the stops its live times put it between, and
  every vehicle glides along its route's shape between polls
- [p2000-online.net](https://www.p2000-online.net): decoded p2000 pages of veiligheidsregio utrecht,
  archived in the durable object for the heatmap and the day chart
- [pdok locatieserver](https://www.pdok.nl): geocoding of the p2000 messages
- [adsb.lol](https://adsb.lol): aircraft, with helicopters and trauma helicopters (callsign LIFE…)
  marked
- [ndw](https://opendata.ndw.nu): jams, accidents, obstacles, closures, roadworks and bridge openings
- [luchtmeetnet](https://www.luchtmeetnet.nl): the air quality index of the stations in the region
- [rijkswaterstaat](https://waterinfo.rws.nl): water levels on the lek, the vecht and the canals
- [meteoalarm](https://meteoalarm.org): the knmi weather warnings
- [energyzero](https://www.energyzero.nl): today's hourly power prices
- [veiligstallen](https://www.veiligstallen.nl) and the p-route data: free places in bicycle garages
  and car parks
- [rainviewer](https://www.rainviewer.com), [buienradar](https://www.buienradar.nl): rain radar and
  the weather in de bilt
- [rtv utrecht](https://www.rtvutrecht.nl) and [ad utrecht](https://www.ad.nl/utrecht): local news
- [lucide](https://lucide.dev): the map's icons
- [openfreemap](https://openfreemap.org): map tiles, and the shops, food, care, culture and schools
  in them, shown from zoom 14
- [openstreetmap](https://www.openstreetmap.org) via overpass: train and tram stations,
  hospitals, fire stations, police stations and ambulance posts, shown at every zoom

with a free key, see `.dev.vars.example`:

- [ns](https://apiportal.ns.nl): train positions (`NS_API_KEY`). a train glides along the
  nearest track at its speed until its next position comes in

parked, built but switched off (`grep -rn "parked:" src` finds every spot):

- ships, from [aisstream](https://aisstream.io) (`AISSTREAM_API_KEY`)
- wind: the share of sun and wind in the power mix, from [ned](https://ned.nl) (`NED_API_KEY`).
  untested, as there was no key yet

## stack

react (on redact), tanstack start, maplibre, tailwindcss and vite+, on cloudflare workers

## development

```sh
pnpm install
pnpm dev
```

- `pnpm check` checks the formatting, lint and types
- `pnpm build` builds for production
- `pnpm preview` runs the production build in workerd
- `pnpm gtfs` regenerates `src/lib/ov-routes.gen.json`, `ov-stops.gen.json` and
  `ov-shapes.gen.json` from the national gtfs feed (a 235 MB download). the realtime feeds only have
  route and stop ids, these map them to line numbers, places and the roads the routes take
- `pnpm places` regenerates `src/lib/places.gen.json`, the stations and emergency services, from
  openstreetmap
- `pnpm province` regenerates `src/lib/province.gen.json`, the border of the province, from the
  kadaster's administrative boundaries on [pdok](https://www.pdok.nl)

## feeds

every feed lives in one durable object, `FeedHub` (`src/lib/feed-hub.server.ts`), so each upstream
is polled once for all viewers instead of once per worker isolate. a read answers right away with
the latest snapshot and refreshes it in the background once it is older than the feed's interval,
so nothing is polled while nobody watches. when an upstream fails, the last snapshot stays, marked
as failing, and its panel shows the lost link

it needs the workers paid plan: decoding the national realtime feed takes more cpu time than the
free plan allows
