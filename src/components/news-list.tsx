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
        <li
          key={item.id}
          className={cn(
            !initialIds.has(item.id) &&
              "grid grid-rows-[1fr] transition-[grid-template-rows,opacity,background-color] duration-[320ms,240ms,1800ms] ease-out *:min-h-0 *:overflow-hidden motion-reduce:transition-[opacity,background-color] motion-reduce:duration-[200ms,1800ms] starting:grid-rows-[0fr] starting:bg-glow/15 starting:opacity-0",
          )}
        >
          <div>
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="block p-2 transition-[transform,background-color,opacity] duration-150 ease-out hover:bg-white/5 active:scale-[0.985]"
            >
              <div className="flex justify-between text-[0.625rem] tracking-[0.08em] text-dim uppercase">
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
