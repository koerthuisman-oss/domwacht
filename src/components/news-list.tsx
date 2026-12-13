import { useNow } from "#hooks/use-now";
import { formatAge } from "#lib/format";
import type { NewsItem } from "#lib/types";
import { cn } from "cn";

interface NewsListProps {
  items: Array<NewsItem>;
  /** items that were there when the page loaded. the others arrive while you watch */
  initialIds: ReadonlySet<string>;
}

export function NewsList({ items, initialIds }: NewsListProps) {
  const now = useNow();

  if (items.length === 0) {
    return <p className="px-3.5 py-6 text-dim">geen nieuws</p>;
  }

  return (
    <ol className="px-1.5 pb-3">
      {items.map((item) => (
        <li key={item.id} className={cn(!initialIds.has(item.id) && "arriving")}>
          <div>
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="block pressable-row p-2 hover:bg-white/5"
            >
              <div className="flex justify-between label">
                <span className="text-amber">{item.source}</span>
                <span className="tabular-nums">{formatAge(item.time, now)}</span>
              </div>
              <p className="mt-1 leading-snug text-pretty">{item.title}</p>
            </a>
          </div>
        </li>
      ))}
    </ol>
  );
}
