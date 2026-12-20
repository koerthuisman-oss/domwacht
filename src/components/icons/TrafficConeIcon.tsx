import type { SVGProps } from "react";

export function TrafficConeIcon(props: SVGProps<SVGSVGElement>) {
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
      <path d="M6 19L9.7 5.11A1.5 1.5 0 0 1 11.15 4H12.85A1.5 1.5 0 0 1 14.3 5.11L18 19" />
      <path d="M3 19H21" />
      <path d="M9.2 9.5Q12 11 14.8 9.5" />
      <path d="M7.33 14Q12 16 16.67 14" />
    </svg>
  );
}
