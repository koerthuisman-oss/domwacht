import {
  AmbulanceIcon,
  BuildingsIcon,
  CloudSunIcon,
  TrafficConeIcon,
  FireIcon,
  HistoryIcon,
  LayersIcon,
  NewspaperIcon,
  TramIcon,
} from "./icons";
import { useEffect, useLayoutEffect, useRef } from "react";
import { hapticTrigger } from "ios-haptics";

const sections = [
  { id: "brand", label: "Brand", title: "Brandweer", icon: FireIcon },
  { id: "ov", label: "OV", title: "Openbaar vervoer", icon: TramIcon },
  { id: "zorg", label: "Zorg", title: "Ambulance", icon: AmbulanceIcon },
  { id: "weg", label: "Weg", title: "Wegverkeer", icon: TrafficConeIcon },
  { id: "weer", label: "Weer", title: "Weer en milieu", icon: CloudSunIcon },
  { id: "stad", label: "Stad", title: "Parkeren", icon: BuildingsIcon },
  { id: "nieuws", label: "Nieuws", title: "Lokaal nieuws", icon: NewspaperIcon },
  { id: "historie", label: "Historie", title: "Historie · 7 dagen", icon: HistoryIcon },
  { id: "lagen", label: "Lagen", title: "Kaartlagen", icon: LayersIcon },
] as const;
export type SheetTab = (typeof sections)[number]["id"];

export function sectionTitle(tab: SheetTab) {
  return sections.find((section) => section.id === tab)?.title;
}

/** puts the highlight over a tab, at its size */
function place(nav: HTMLElement | null, mark: HTMLElement | null, tab: SheetTab) {
  const button = nav?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
  if (!button || !mark) {
    return;
  }
  mark.style.width = `${button.offsetWidth}px`;
  mark.style.height = `${button.offsetHeight}px`;
  mark.style.transform = `translate(${button.offsetLeft}px, ${button.offsetTop}px)`;
}

export function SheetTabs({
  active,
  open,
  onChange,
}: {
  active: SheetTab;
  open: boolean;
  onChange: (tab: SheetTab) => void;
}) {
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open) {
      rail.current
        ?.querySelector(`[data-tab="${active}"]`)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [active, open]);

  // the highlight slides to the picked tab, a transition, so picking another one halfway turns
  // it around from where it is. measured, since the tabs differ in size and the rail turns
  // from a column into a row on a phone
  const highlight = useRef<HTMLSpanElement>(null);
  const current = useRef(active);
  // a new pick slides there
  useLayoutEffect(() => {
    current.current = active;
    place(rail.current, highlight.current, active);
  }, [active]);
  // the first placement and a layout change, like turning a phone, jump there
  useEffect(() => {
    const nav = rail.current;
    const mark = highlight.current;
    if (!nav || !mark) {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      mark.dataset.still = "";
      place(nav, mark, current.current);
      requestAnimationFrame(() => delete mark.dataset.still);
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      ref={rail}
      aria-label="Weergaven"
      className="relative z-1 row-start-4 flex scrollbar-none overflow-x-auto overscroll-x-contain bg-panel/75 p-1 shadow-[0_6px_24px_#0006] [animation-delay:60ms] motion-safe:animate-enter-bottom contrast-more:bg-[#010405] lg:col-start-1 lg:row-start-2 lg:scrollbar-thin lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:motion-safe:animate-enter-left [@media(prefers-reduced-transparency:reduce)]:bg-panel"
    >
      <span
        ref={highlight}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 bg-glow/12 shadow-[inset_0_0_0_1px] shadow-glow/20 transition-[transform,width,height,opacity] duration-260 ease-out data-hidden:opacity-0 data-still:transition-none motion-reduce:transition-opacity"
        data-hidden={open ? undefined : ""}
        data-still=""
      />
      {sections.map(({ id, icon: Icon, label, title }) => (
        <button
          key={id}
          data-tab={id}
          type="button"
          ref={hapticTrigger}
          title={title}
          aria-controls="logbook"
          aria-pressed={open && active === id}
          className="relative grid min-h-12 min-w-18 flex-1 basis-0 place-content-center justify-items-center gap-1.25 text-[9px] text-dim uppercase transition-[background-color,color,transform] duration-150 ease-out hover:bg-glow/8 hover:text-glow aria-pressed:text-glow motion-safe:active:scale-96 lg:w-full lg:min-w-0 lg:flex-none"
          onClick={() => onChange(id)}
        >
          <Icon aria-hidden="true" width={19} height={19} />
          {label}
        </button>
      ))}
    </nav>
  );
}
