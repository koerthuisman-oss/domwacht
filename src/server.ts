import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

// wrangler finds durable object classes among the exports of the worker
export { FeedHub } from "#lib/feed-hub.server";

// Robau doesn't serve CORS headers. Only relay the public model index
// versioned binary tiles and facade textures, without forwarding cookies or redirects.
const tilePath =
  /^\/(?:tiles_q\/blocks\/B-?\d{1,2}_-?\d{1,2}|tiles_q2\/-?\d{1,2}_-?\d{1,2}\/(?:l|m|[hgs]\d{2}|wl?|dom(?:_far)?))\.glb$/;

async function model(url: URL) {
  const path = url.pathname.slice("/utrecht-model".length);
  const index = path === "/3dtiles/tileset_q2.json" && !url.search;
  const facade = /^\/facades\/[\w.-]+\.(png|jpg|webp)$/.exec(path)?.[1];
  const texture = facade && !url.search;
  if (!index && !texture && !(tilePath.test(path) && /^\?v=[a-f0-9]{8}$/.test(url.search))) {
    return new Response(null, { status: 404 });
  }
  const response = await fetch("https://utrecht3d.robau.nl" + path + url.search, {
    redirect: "manual",
  });
  if (!response.ok) {
    return new Response(null, { status: response.status === 404 ? 404 : 502 });
  }
  return new Response(response.body, {
    headers: {
      "Content-Type": index
        ? "application/json"
        : texture
          ? "image/" + (facade === "jpg" ? "jpeg" : facade)
          : "model/gltf-binary",
      "Cache-Control":
        index || texture ? "public, max-age=300" : "public, max-age=31536000, immutable",
    },
  });
}

export default createServerEntry({
  fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname.startsWith("/utrecht-model/")) {
      return model(url);
    }
    return handler.fetch(request);
  },
});
