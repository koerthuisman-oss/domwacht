// keys for the feeds that need one. a feed without its key stays empty, see the readme.
// set them with `wrangler secret put <name>`, and locally in .dev.vars
declare namespace Cloudflare {
  interface Env {
    NS_API_KEY?: string;
    NED_API_KEY?: string;
    AISSTREAM_API_KEY?: string;
  }
}
