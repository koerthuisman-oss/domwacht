import { useNow } from "#hooks/use-now";
import { formatAge } from "#lib/format";
import type { Snapshot } from "#lib/types";
import { cn } from "cn";
import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  /** the feed the panel shows, for its live indicator */
  feed?: Snapshot<unknown>;
  className?: string;
  children: ReactNode;
}

/** a framed box with a title bar, the building block of the dashboard */
export function Panel({ title, feed, className, children }: PanelProps) {
  return (
    <section className={cn("flex min-h-0 flex-col border border-line bg-panel", className)}>
      <header className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <h2 className="label text-glow">{title}</h2>
        {feed && <FeedStatus feed={feed} />}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}

function FeedStatus({ feed }: { feed: Snapshot<unknown> }) {
  const now = useNow();

  return (
    <span className={cn("flex items-center gap-1.5 label", feed.failing && "text-alert")}>
      <span
        className={cn(
          "size-1.5 rounded-full",
          feed.failing ? "bg-alert" : "animate-pulse bg-ok shadow-[0_0_6px] shadow-ok",
        )}
      />
      {feed.failing ? "link lost" : "live"}
      {feed.updatedAt > 0 && ` · ${formatAge(feed.updatedAt, now)}`}
    </span>
  );
}
