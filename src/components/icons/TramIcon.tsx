import type { SVGProps } from "react";

export function TramIcon(props: SVGProps<SVGSVGElement>) {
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
      <path d="M6 7L18 7C19.66 7 21 8.34 21 10L21 14C21 15.33 20.14 16.45 18.94 16.85M15.05 17L8.95 17M5.06 16.85C3.86 16.45 3 15.33 3 14L3 10C3 8.34 4.34 7 6 7" />
      <path d="M3 11H21" />
      <path d="M9 7V11" />
      <path d="M15 7V11" />
      <path d="M9 7L13 3" />
      <path d="M3 3H21" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
    </svg>
  );
}
