import type { Snapshot } from "#lib/types";

/**
 * the latest value of an upstream. a read answers right away with the value it has, and starts a
 * refresh in the background once that value is `interval` ms old. so an upstream gets at most one
 * request per interval however many people watch, and none while nobody does. only the first read
 * waits for the upstream
 */
export class Feed<T> {
  readonly #interval: number;
  readonly #load: () => Promise<T>;
  #snapshot: Snapshot<T> | undefined;
  #refreshing: Promise<void> | undefined;
  #refreshedAt = 0;

  constructor(interval: number, load: () => Promise<T>) {
    this.#interval = interval;
    this.#load = load;
  }

  async read() {
    if (Date.now() - this.#refreshedAt >= this.#interval) {
      this.#refreshedAt = Date.now();
      this.#refreshing ??= this.#refresh();
    }

    if (!this.#snapshot) {
      await this.#refreshing;
    }

    if (!this.#snapshot) {
      throw new Error("the upstream failed, the next try waits for the interval");
    }

    return this.#snapshot;
  }

  /** never rejects. when the upstream fails, the last value stays, marked as failing */
  async #refresh() {
    try {
      this.#snapshot = { data: await this.#load(), updatedAt: Date.now(), failing: false };
    } catch (error) {
      // the panel only shows that the link is lost, the worker log says why. as text: workers
      // logs keeps only the stack of an error object, not its message
      // oxlint-disable-next-line no-console
      console.warn(`a feed failed to refresh: ${String(error)}`);

      if (this.#snapshot) {
        this.#snapshot = { ...this.#snapshot, failing: true };
      }
    } finally {
      this.#refreshing = undefined;
    }
  }
}
