import type { Snapshot } from "#lib/types";
import { useEffect, useState } from "react";

/** a feed that hasn't loaded yet. `usePoll` asks for it right away */
export const pending = <T>(data: T): Snapshot<T> => ({ data, updatedAt: 0, failing: false });

/**
 * `initial`, replaced by what `load` returns every `interval` ms. it doesn't poll while the tab
 * is hidden, so a dashboard left open in the background costs the upstreams nothing.
 * `failing` is also set when the worker can't be reached
 */
export function usePoll<T>(
  load: () => Promise<Snapshot<T>>,
  interval: number,
  initial: Snapshot<T>,
) {
  const [snapshot, setSnapshot] = useState(initial);

  // a feed that hasn't loaded yet polls right away, the others wait their interval
  const firstPollIn = initial.updatedAt > 0 || initial.failing ? interval : 0;

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      if (document.visibilityState === "visible") {
        try {
          const next = await load();

          if (!stopped) {
            setSnapshot(next);
          }
        } catch {
          if (!stopped) {
            setSnapshot((previous) => ({ ...previous, failing: true }));
          }
        }
      }

      if (!stopped) {
        timer = setTimeout(() => void poll(), interval);
      }
    }

    timer = setTimeout(() => void poll(), firstPollIn);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [load, interval, firstPollIn]);

  return snapshot;
}
