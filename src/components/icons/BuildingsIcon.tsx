import type { SVGProps } from "react";

export function BuildingsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M7 9V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-7" />
      <rect x="3" y="9" width="8" height="12" rx="3" />
      <path d="M7 13h0" />
      <path d="M7 17h0" />
      <path d="M17 7h0" />
      <path d="M17 11h0" />
      <path d="M17 15h0" />
    </svg>
  );
}
