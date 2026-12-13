# domwacht

a live operations picture of utrecht: public transport, emergency services, aircraft, rain and news
on one map

## data sources

- [ovapi](https://gtfs.ovapi.nl): gtfs-realtime vehicle positions and delays of all dutch public
  transport. a vehicle without gps is placed between the stops its live times put it between, and
  every vehicle glides along its path between polls
- [p2000-online.net](https://www.p2000-online.net): decoded p2000 pages of veiligheidsregio utrecht
- [pdok locatieserver](https://www.pdok.nl): geocoding of the p2000 messages
- [adsb.lol](https://adsb.lol): aircraft positions
- [rainviewer](https://www.rainviewer.com): rain radar
- [buienradar](https://www.buienradar.nl): weather in de bilt
- [rtv utrecht](https://www.rtvutrecht.nl) and [ad utrecht](https://www.ad.nl/utrecht): local news
- [openfreemap](https://openfreemap.org): map tiles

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
- `pnpm gtfs` regenerates `src/lib/ov-routes.gen.json` and `src/lib/ov-stops.gen.json` from the
  national gtfs feed (a 235 MB download). the realtime feeds only have route and stop ids, these
  map them to line numbers and places

## feeds

every feed lives in one durable object, `FeedHub` (`src/lib/feed-hub.server.ts`), so each upstream
is polled once for all viewers instead of once per worker isolate. a read answers right away with
the latest snapshot and refreshes it in the background once it is older than the feed's interval,
so nothing is polled while nobody watches. when an upstream fails, the last snapshot stays, marked
as failing, and its panel shows the lost link

it needs the workers paid plan: decoding the national realtime feed takes more cpu time than the
free plan allows
