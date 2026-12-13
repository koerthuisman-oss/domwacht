import { loadAircraft } from "#lib/aircraft.server";
import { Feed } from "#lib/feed.server";
import { loadNews } from "#lib/news.server";
import { loadVehicles } from "#lib/ov.server";
import { loadIncidents } from "#lib/p2000.server";
import { loadWeather } from "#lib/weather.server";
import { DurableObject, env } from "cloudflare:workers";

/**
 * holds every feed. there is one for the whole app, so each upstream is polled once for all
 * viewers, instead of once per worker isolate. ovapi rate limits, and p2000 is scraped
 */
export class FeedHub extends DurableObject<Env> {
  #vehicles = new Feed(15_000, loadVehicles);
  #incidents = new Feed(20_000, loadIncidents);
  #news = new Feed(60_000, loadNews);
  #aircraft = new Feed(10_000, loadAircraft);
  #weather = new Feed(5 * 60_000, loadWeather);

  vehicles() {
    return this.#vehicles.read();
  }

  incidents() {
    return this.#incidents.read();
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
}

export const feedHub = () => env.FEED_HUB.getByName("utrecht");
