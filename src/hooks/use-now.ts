import { useSyncExternalStore } from "react";

// one timer for every component that shows a clock or an age
let now = Date.now();
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  timer ??= setInterval(() => {
    now = Date.now();

    for (const notify of listeners) {
      notify();
    }
  }, 1000);

  return () => {
    listeners.delete(listener);

    if (listeners.size > 0) {
      return;
    }

    clearInterval(timer);
    timer = undefined;
  };
}

/** the time in ms, updated every second */
export function useNow() {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => now,
  );
}
