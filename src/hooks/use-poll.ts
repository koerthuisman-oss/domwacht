import type { Snapshot } from "#lib/types";
import { useEffect, useState } from "react";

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

    timer = setTimeout(() => void poll(), interval);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [load, interval]);

  return snapshot;
}
