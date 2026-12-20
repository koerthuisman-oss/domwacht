import type { SVGProps } from "react";

export function NewspaperIcon(props: SVGProps<SVGSVGElement>) {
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
      <path d="M5 21H18a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3H10a3 3 0 0 0-3 3V19a2 2 0 0 1-2 2Z" />
      <path d="M7 9H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2" />
      <rect x="11" y="7" width="6" height="2" rx="1" />
      <path d="M11 13H17" />
      <path d="M11 17H15" />
    </svg>
  );
}
