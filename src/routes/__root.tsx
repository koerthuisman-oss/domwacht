import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import styleCss from "../style.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      // oxlint-disable-next-line unicorn/text-encoding-identifier-case
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#020608" },
      { name: "description", content: "live operations picture of utrecht" },
      { title: "domwacht" },
    ],
    links: [
      { rel: "stylesheet", href: styleCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootDocument,
  component: Outlet,
  notFoundComponent: NotFound,
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="bg-void scheme-dark">
      <head>
        <HeadContent />
      </head>
      <body className="overflow-hidden font-mono text-sm text-text antialiased [font-synthesis:none]">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function NotFound() {
  return (
    <main className="grid h-dvh place-items-center">
      <p className="text-[0.625rem] tracking-[0.08em] text-alert uppercase">404 // signal lost</p>
    </main>
  );
}
