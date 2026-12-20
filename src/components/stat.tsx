import { cn } from "cn";

interface StatProps {
  label: string;
  value: string | number;
  tone?: "glow" | "amber" | "alert";
}

const tones = { glow: "text-glow", amber: "text-amber", alert: "text-alert" };

/** a big number with a small label. large digits want tight tracking */
export function Stat({ label, value, tone = "glow" }: StatProps) {
  return (
    <div className="bg-white/4 px-2.5 py-2">
      <div className="text-[0.625rem] tracking-[0.08em] text-dim uppercase">{label}</div>
      <div className={cn("mt-0.5 text-xl font-medium tracking-tight tabular-nums", tones[tone])}>
        {value}
      </div>
    </div>
  );
}
