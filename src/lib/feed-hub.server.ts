import { loadAircraft } from "#lib/aircraft.server";
import { loadAirQuality } from "#lib/air-quality.server";
import { loadEnergy } from "#lib/energy.server";
import { Feed } from "#lib/feed.server";
import { loadNews } from "#lib/news.server";
import { loadVehicles } from "#lib/ov.server";
import { loadIncidents } from "#lib/p2000.server";
import { loadParking } from "#lib/parking.server";
import { loadRoadEvents } from "#lib/roads.server";
import { loadTraffic } from "#lib/traffic.server";
import { loadTrains } from "#lib/trains.server";
import type { Incident, PastIncident } from "#lib/types";
import { loadWarnings } from "#lib/warnings.server";
import { loadWaterLevels } from "#lib/water.server";
import { loadWebcams } from "#lib/webcams.server";
import { loadWeather } from "#lib/weather.server";
import { DurableObject, env } from "cloudflare:workers";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

const minute = 60_000;

/** the archive keeps this many days of p2000 pages */
const keepDays = 30;
/** the history feed returns this many days */
const historyDays = 7;

const pastIncident = v.object({
  id: v.string(),
  time: v.number(),
  discipline: v.picklist(["ambulance", "brandweer", "politie", "knrm", "other"]),
  priority: v.number(),
  lon: v.number(),
  lat: v.number(),
});

/**
 * holds every feed. there is one for the whole app, so each upstream is polled once for all
 * viewers, instead of once per worker isolate. ovapi rate limits, and p2000 is scraped.
 * it also keeps an archive of the p2000 pages in its sqlite storage
 */
export class FeedHub extends DurableObject<Env> {
  // ovapi writes its feeds once a minute and rate limits, so twice a minute is enough
  #vehicles = new Feed(30_000, loadVehicles);
  #trains = new Feed(20_000, loadTrains);

  #incidents = new Feed(20_000, async () => {
    const incidents = await loadIncidents();
    this.#archive(incidents);
    return incidents;
  });

  #history = new Feed(5 * minute, async () => this.#readArchive());
  #news = new Feed(minute, loadNews);
  // adsb.lol allows 500 requests a day. adsb.fi allows more, but turns cloudflare away
  #aircraft = new Feed(3 * minute, loadAircraft);
  #weather = new Feed(5 * minute, loadWeather);
  #warnings = new Feed(10 * minute, loadWarnings);
  #roads = new Feed(2 * minute, loadRoadEvents);
  // ndw measures once a minute. an unchanged file is a 304
  #traffic = new Feed(minute, loadTraffic);
  #airQuality = new Feed(15 * minute, loadAirQuality);
  #parking = new Feed(2 * minute, loadParking);
  #water = new Feed(10 * minute, loadWaterLevels);
  #energy = new Feed(15 * minute, loadEnergy);
  // windy's image urls run out after 10 minutes, a browser may hold one for 4 more
  #webcams = new Feed(4 * minute, loadWebcams);

  constructor(ctx: DurableObjectState, bindings: Env) {
    super(ctx, bindings);

    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS incidents (
        id TEXT PRIMARY KEY,
        time INTEGER NOT NULL,
        discipline TEXT NOT NULL,
        priority INTEGER NOT NULL,
        lon REAL NOT NULL,
        lat REAL NOT NULL
      );
      CREATE INDEX IF NOT EXISTS incidents_time ON incidents (time);
    `);
  }

  /** stores the pages that have a place. a page that is already stored stays as it is */
  #archive(incidents: Array<Incident>) {
    for (const { id, time, discipline, priority, place } of incidents) {
      if (place) {
        this.ctx.storage.sql.exec(
          "INSERT OR IGNORE INTO incidents VALUES (?, ?, ?, ?, ?, ?)",
          id,
          time,
          discipline,
          priority ?? 3,
          place.lon,
          place.lat,
        );
      }
    }

    this.ctx.storage.sql.exec(
      "DELETE FROM incidents WHERE time < ?",
      Date.now() - keepDays * 24 * 60 * minute,
    );
  }

  #readArchive(): Promise<Array<PastIncident>> {
    const since = Date.now() - historyDays * 24 * 60 * minute;
    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM incidents WHERE time >= ? ORDER BY time", since)
      .toArray();

    return Promise.resolve(v.parse(v.array(pastIncident), rows));
  }

  vehicles() {
    return this.#vehicles.read();
  }

  trains() {
    return this.#trains.read();
  }

  incidents() {
    return this.#incidents.read();
  }

  history() {
    return this.#history.read();
  }

  news() {
    return this.#news.read();
  }

  aircraft() {
    return this.#aircraft.read();
  }

  weather() {
    return this.#weather.read();
  }

  warnings() {
    return this.#warnings.read();
  }

  roads() {
    return this.#roads.read();
  }

  traffic() {
    return this.#traffic.read();
  }

  airQuality() {
    return this.#airQuality.read();
  }

  parking() {
    return this.#parking.read();
  }

  water() {
    return this.#water.read();
  }

  energy() {
    return this.#energy.read();
  }

  webcams() {
    return this.#webcams.read();
  }
}

export const feedHub = () => env.FEED_HUB.getByName("utrecht");
