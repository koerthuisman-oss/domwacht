import { SearchIcon, XIcon } from "./icons";
import { fetchAddresses } from "#lib/address.functions";
import type { Address } from "#lib/types";
import { cn } from "cn";
import type { KeyboardEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";

interface AddressSearchProps {
  /** a result was picked: the map flies there and marks it */
  onSelect: (address: Address) => void;
  /** the field was cleared: the mark goes */
  onClear: () => void;
  className?: string;
}

/** long enough to not ask pdok for every letter, short enough to feel like it follows you */
const debounce = 200;

const kindLabel: Record<Address["kind"], string> = {
  adres: "adres",
  weg: "straat",
  woonplaats: "plaats",
};

/**
 * a search box for an address, a street or a town. the arrows walk the results, enter flies
 * to the highlighted one, or to the first when none is
 */
export function AddressSearch({ onSelect, onClear, className }: AddressSearchProps) {
  const [text, setText] = useState("");
  const [results, setResults] = useState<Array<Address>>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [failed, setFailed] = useState(false);
  /** the text the results are for, so "nothing found" waits for the answer */
  const [answered, setAnswered] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();

  // only the answer to the latest text counts, an older one can arrive after it
  const latest = useRef(0);

  useEffect(() => {
    const query = text.trim();

    const request = ++latest.current;
    // shorter is no search, the list hides until there is one
    if (query.length < 2) {
      return undefined;
    }

    async function search() {
      try {
        const found = await fetchAddresses({ data: query });

        if (request === latest.current) {
          setResults(found);
          setActive(-1);
          setFailed(false);
          setAnswered(query);
        }
      } catch {
        if (request === latest.current) {
          setResults([]);
          setFailed(true);
          setAnswered(query);
        }
      }
    }

    const timer = setTimeout(() => void search(), debounce);

    return () => clearTimeout(timer);
  }, [text]);

  function pick(address: Address) {
    setText(address.name);
    setOpen(false);
    setActive(-1);
    input.current?.blur();
    onSelect(address);
  }

  function clear() {
    setText("");
    setResults([]);
    setAnswered("");
    setOpen(false);
    onClear();
    input.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!showList && event.key !== "Escape") {
      return;
    }
    if (event.key === "ArrowDown" && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === "ArrowUp" && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      setActive((index) => (index <= 0 ? results.length : index) - 1);
    } else if (event.key === "Enter") {
      const address = results[active] ?? results[0];

      if (address) {
        event.preventDefault();
        pick(address);
      }
    } else if (event.key === "Escape") {
      // the page's escape deselects an incident, that can wait for the next press
      event.stopPropagation();

      if (open) {
        setOpen(false);
      } else {
        input.current?.blur();
      }
    }
  }

  const query = text.trim();
  const showList = open && query.length >= 2 && answered === query;

  useEffect(() => {
    if (showList && active >= 0) {
      container.current
        ?.querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: "nearest" });
    }
  }, [active, showList]);

  return (
    <div
      ref={container}
      className={cn("relative", className)}
      // tabbing on to a result keeps the list, tabbing away from the search closes it
      onBlur={(event) => {
        if (!container.current?.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <div className="flex h-11 items-center gap-1.5">
        <SearchIcon aria-hidden="true" className="shrink-0 text-dim" width="13" height="13" />
        <input
          ref={input}
          type="search"
          maxLength={100}
          aria-label="Zoek een adres"
          aria-controls={listId}
          placeholder="Zoek een adres"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-faint [&::-webkit-search-cancel-button]:hidden"
        />
        {text && (
          <button
            type="button"
            aria-label="Zoekveld leegmaken"
            onClick={clear}
            className="shrink-0 cursor-pointer px-0.5 text-dim hover:text-glow"
          >
            <XIcon width={16} height={16} className="mx-auto" aria-hidden="true" />
          </button>
        )}
      </div>

      {showList && (
        <ul
          id={listId}
          aria-label="Gevonden adressen"
          className="absolute top-full left-0 z-10 mt-1 max-h-[55dvh] w-full max-w-96 overflow-y-auto overscroll-contain border border-line bg-panel/95 shadow-lg"
        >
          {results.map((address, index) => (
            <li key={address.id}>
              <button
                type="button"
                aria-current={index === active}
                onClick={() => pick(address)}
                onMouseEnter={() => setActive(index)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-left text-xs aria-current:bg-glow/15 aria-current:text-glow"
              >
                <span className="min-w-0 wrap-anywhere">{address.name}</span>
                <span className="shrink-0 text-[0.625rem] tracking-[0.08em] text-dim uppercase">
                  {kindLabel[address.kind]}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-2.5 text-[0.625rem] tracking-[0.08em] text-dim uppercase">
              {failed ? "zoeken lukt nu niet" : "geen adres gevonden in de provincie"}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
