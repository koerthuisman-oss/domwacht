import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

// wrangler finds durable object classes among the exports of the worker
export { FeedHub } from "#lib/feed-hub.server";

export default createServerEntry({
  fetch(request) {
    return handler.fetch(request);
  },
});
