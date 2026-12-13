import type { NewsItem } from "#lib/types";
import { fetchOk } from "#lib/upstream.server";
import { XMLParser } from "fast-xml-parser";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

// local news only. duic and politie.nl refuse automated requests
const sources = [
  { name: "RTV Utrecht", url: "https://www.rtvutrecht.nl/rss/nieuws.xml" },
  { name: "AD Utrecht", url: "https://www.ad.nl/utrecht/rss.xml" },
];

// ad posts generated weather reports, the weather panel covers those
const generatedAuthor = "Automatisch bericht";

const rssItem = v.object({
  title: v.string(),
  link: v.string(),
  pubDate: v.string(),
  author: v.optional(v.string()),
});

const rss = v.object({
  rss: v.object({
    channel: v.object({
      // the parser makes a lone item an object instead of a list
      item: v.pipe(
        v.union([v.array(rssItem), rssItem]),
        v.transform((item) => (Array.isArray(item) ? item : [item])),
      ),
    }),
  }),
});

// tag values stay strings, so a headline like "2026" doesn't become a number
const parser = new XMLParser({ parseTagValue: false });

async function readSource({ name, url }: (typeof sources)[number]): Promise<Array<NewsItem>> {
  const response = await fetchOk(url);
  const feed = v.parse(rss, parser.parse(await response.text()));

  return feed.rss.channel.item.flatMap((item) =>
    item.author === generatedAuthor
      ? []
      : [
          {
            id: item.link,
            source: name,
            title: item.title,
            url: item.link,
            time: Date.parse(item.pubDate),
          },
        ],
  );
}

/** the latest headlines of all sources, newest first. a source that is down is left out */
export async function loadNews() {
  const results = await Promise.allSettled(sources.map(readSource));

  return results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .toSorted((a, b) => b.time - a.time)
    .slice(0, 50);
}
