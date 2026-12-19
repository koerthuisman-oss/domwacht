<p align="center">
  <img src="public/favicon.svg" alt="" width="96" height="96">
</p>

<h1 align="center">domwacht</h1>

<p align="center">
  a live operations picture of utrecht: public transport, emergency services, aircraft, rain and
  news on one map
</p>

<p align="center">
  <a href="https://domwacht.tijn.dev">domwacht.tijn.dev</a>
</p>

![the map of the province with buses, trains and p2000 pages, between the alarm list and the transit panel](docs/screenshot.webp)

## data sources

without a key:

- [ovapi](https://gtfs.ovapi.nl): gtfs-realtime vehicle positions and delays of all dutch public
  transport. a vehicle without gps is placed between the stops its live times put it between, and
  every vehicle glides along its route's shape between polls
- [p2000-online.net](https://www.p2000-online.net): decoded p2000 pages of veiligheidsregio utrecht,
  archived in the durable object for the heatmap and the day chart
- [pdok locatieserver](https://www.pdok.nl): geocoding of the p2000 messages, and the address
  search in the top bar, which flies to an address, street or town in the province and marks it
- [pdok luchtfoto](https://www.pdok.nl): this year's
  aerial photo of the netherlands, under the data when the "foto" layer is on
- [adsb.lol](https://adsb.lol): aircraft, with helicopters and trauma helicopters (callsign LIFE…)
  marked
- [ndw](https://opendata.ndw.nu): jams, accidents, obstacles, closures, roadworks and bridge openings,
  and the speed every detection loop on the motorways measures each minute, which colors the
  motorways green, amber, red or dark red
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
- [gemeente utrecht](https://data.overheid.nl/dataset/utrecht-oov-cameraregister-openbaar-20251125):
  the city's camera register, the public order cameras and the ones that count passers-by in the
  centre. where they are, not what they see: the city publishes no images

with a free key, see `.dev.vars.example`:

- [ns](https://apiportal.ns.nl): train positions (`NS_API_KEY`). a train glides along the
  nearest track at its speed until its next position comes in
- [windy](https://api.windy.com/webcams): the live webcams in the province (`WINDY_API_KEY`). a
  click shows the latest image, linked to its page on windy. the free tier's image links run out
  after 10 minutes, so the feed refreshes every 4

## stack

react (on redact), tanstack start, maplibre, tailwindcss and vite+, on cloudflare workers

## development

```sh
pnpm install
pnpm dev
```

- `pnpm check` checks the formatting, lint and types
- `pnpm test` runs the property tests in `test/`. fast-check tries hundreds of generated inputs
  against each invariant, such as "a vehicle never goes back along its path" or "a dutch time reads
  back as the moment it was", and shrinks a failure to its smallest case
- `pnpm build` builds for production
- `pnpm preview` runs the production build in workerd
- `pnpm gtfs` regenerates `src/lib/ov-routes.gen.json`, `ov-stops.gen.json` and
  `ov-shapes.gen.json` from the national gtfs feed (a 235 MB download). the realtime feeds only have
  route and stop ids, these map them to line numbers, places and the roads the routes take
- `pnpm places` regenerates `src/lib/places.gen.json`, the stations and emergency services, from
  openstreetmap
- `pnpm province` regenerates `src/lib/province.gen.json`, the border of the province, from the
  kadaster's administrative boundaries on [pdok](https://www.pdok.nl)
- `pnpm traffic` regenerates `src/lib/traffic.gen.json`, the detection loops on the motorways in
  the region and the stretches between them, from ndw's register of measurement sites (a 13 MB
  download, over 400 MB as text)
- `pnpm cameras` regenerates `src/lib/cameras.gen.json`, the city's street cameras, from its
  camera register

## feeds

every feed lives in one durable object, `FeedHub` (`src/lib/feed-hub.server.ts`), so each upstream
is polled once for all viewers instead of once per worker isolate. a read answers right away with
the latest snapshot and refreshes it in the background once it is older than the feed's interval,
so nothing is polled while nobody watches. when an upstream fails, the last snapshot stays, marked
as failing, and its panel shows the lost link

it needs the workers paid plan: decoding the national realtime feed takes more cpu time than the
free plan allows

## license

[AGPL-3.0](LICENSE). if you run a changed version, also as a web service, you must publish its source
under the same license
