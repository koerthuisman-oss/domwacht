import type { ReactNode } from "react";

/** one row on every screen: the name, the search as part of the bar, then square icon buttons */
export function TopBar({ search, children }: { search: ReactNode; children: ReactNode }) {
  return (
    <header className="relative z-5 col-span-full flex min-h-13 items-center bg-panel/75 py-1 pr-1 pl-4 shadow-[0_6px_24px_#0006] motion-safe:animate-enter-top contrast-more:bg-[#010405] [@media(prefers-reduced-transparency:reduce)]:bg-panel">
      <h1 className="shrink-0 pr-3.5 text-lg font-medium tracking-tight">Domwacht</h1>
      <div className="flex min-w-0 flex-1 items-center self-stretch border-l border-line pl-3">
        {search}
      </div>
      <div className="ml-auto flex items-center">{children}</div>
    </header>
  );
}
