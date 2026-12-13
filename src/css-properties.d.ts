// lets inline styles set css custom properties, like `--delay`, without a cast
declare module "react" {
  interface CSSProperties {
    [property: `--${string}`]: string | number;
  }
}

// the empty export makes this file a module, so the declaration above adds to react's types
// instead of replacing them
// oxlint-disable-next-line unicorn/require-module-specifiers
export {};
