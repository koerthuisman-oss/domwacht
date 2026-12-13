import { useNow } from "#hooks/use-now";
import { formatAge } from "#lib/format";
import type { Snapshot } from "#lib/types";
import { cn } from "cn";

/**
 * whether a feed is live and how old its data is. the dot pings once when new data comes in,
 * instead of pulsing forever: a loop says nothing, a ping says "just now"
 */
export function FeedStatus({ feed }: { feed: Snapshot<unknown> }) {
  const now = useNow();

  return (
    <span className={cn("flex items-center gap-1.5 label", feed.failing && "text-alert")}>
      <span className="relative size-1.5">
        <span
          className={cn(
            "absolute inset-0 rounded-full transition-colors duration-150",
            feed.failing ? "bg-alert" : "bg-ok",
          )}
        />
        {!feed.failing && feed.updatedAt > 0 && (
          // a new key per update replays the ping. it can't be reversed, so a keyframe is right
          <span
            key={feed.updatedAt}
            className="absolute inset-0 animate-ping-once rounded-full bg-ok motion-reduce:hidden"
          />
        )}
      </span>
      <span className="tabular-nums">
        {feed.failing ? "link lost" : feed.updatedAt > 0 ? "live" : "laden"}
        {feed.updatedAt > 0 && ` · ${formatAge(feed.updatedAt, now)}`}
      </span>
    </span>
  );
}
