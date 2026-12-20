import type { SVGProps } from "react";

export function AmbulanceIcon(props: SVGProps<SVGSVGElement>) {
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
      <path d="M3 16L3 7.5C3 6.12 4.12 5 5.5 5L13.5 5C14.33 5 15 5.67 15 6.5L15 8C15 8.55 15.45 9 16 9L16.59 9C16.85 9 17.1 9.11 17.29 9.29L20.56 12.56C20.84 12.84 21 13.22 21 13.62L21 16C21 17.1 20.1 18 19 18L18.67 18M15.33 18L8.67 18M5.33 18L5 18C3.9 18 3 17.1 3 16" />
      <path d="M7.5 5a1.5 1.5 0 0 1 3 0" />
      <circle cx="7" cy="19" r="2" />
      <circle cx="17" cy="19" r="2" />
      <path d="M9 9V13" />
      <path d="M7 11H11" />
      <path d="M15 9V13H21" />
    </svg>
  );
}
