import { cn } from "cn";
import type { CSSProperties, ReactNode } from "react";

interface TopBarProps {
  /** the address search, beside the name on a wide screen, under it on a phone */
  search?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** controls on the right edge */
  children?: ReactNode;
}

export function TopBar({ search, className, style, children }: TopBarProps) {
  return (
    <header
      className={cn("flex items-center gap-2 glass px-3 py-2 lg:gap-x-4", className)}
      style={style}
    >
      <h1 className="ml-2 hidden text-sm font-medium tracking-[0.28em] text-glow uppercase sm:block">
        domwacht
      </h1>
      {search && <div className="min-w-0 flex-1 lg:max-w-72">{search}</div>}
      <div className="ml-auto flex items-center gap-1.5">{children}</div>
    </header>
  );
}
