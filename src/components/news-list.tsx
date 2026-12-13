import { useNow } from "#hooks/use-now";
import { formatAge } from "#lib/format";
import type { NewsItem } from "#lib/types";

export function NewsList({ items }: { items: Array<NewsItem> }) {
  const now = useNow();

  return (
    <ol className="divide-y divide-line/60">
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="block px-3 py-2 hover:bg-glow/5"
          >
            <div className="flex justify-between label">
              <span className="text-amber">{item.source}</span>
              <span>{formatAge(item.time, now)}</span>
            </div>
            <p className="mt-1 leading-snug">{item.title}</p>
          </a>
        </li>
      ))}
    </ol>
  );
}
