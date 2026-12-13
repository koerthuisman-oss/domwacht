import { FeedStatus } from "#components/feed-status";
import type { Snapshot } from "#lib/types";
import { cn } from "cn";
import type { ReactNode } from "react";

interface GlassPanelProps {
  title: string;
  /** the feed the panel shows, for its live indicator */
  feed?: Snapshot<unknown>;
  className?: string;
  /** controls under the title that stay put while the body scrolls, like tabs */
  toolbar?: ReactNode;
  children: ReactNode;
}

/** a glass panel floating over the map, with a title and a scrolling body */
export function GlassPanel({ title, feed, className, toolbar, children }: GlassPanelProps) {
  return (
    <section className={cn("flex min-h-0 flex-col overflow-hidden glass", className)}>
      <header className="flex shrink-0 items-center justify-between gap-3 px-3.5 pt-3 pb-1.5">
        <h2 className="label text-glow">{title}</h2>
        {feed && <FeedStatus feed={feed} />}
      </header>
      {toolbar && <div className="shrink-0 px-3.5 pb-2">{toolbar}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-fade">
        {children}
      </div>
    </section>
  );
}
