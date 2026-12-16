"use client";

import { useEffect, useId, useRef, useState } from "react";
import { addressDetails, searchAddresses, type AddressFill, type AddressHit } from "@/lib/address";
import { field, noAutofill } from "./ui";

/** A street address box that suggests real addresses as you type. It stays an ordinary text box if nothing is picked. */
export function AddressSearch({ value, onType, onPick, placeholder }: { value: string; onType: (v: string) => void; onPick: (f: AddressFill) => void; placeholder?: string }) {
  const id = useId();
  const [hits, setHits] = useState<AddressHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [note, setNote] = useState("");
  const timer = useRef(0);
  const search = useRef<AbortController | null>(null);
  const pickAbort = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      search.current?.abort();
      pickAbort.current?.abort();
    },
    [],
  );

  function type(v: string) {
    onType(v);
    setNote("");
    window.clearTimeout(timer.current);
    search.current?.abort();
    pickAbort.current?.abort();
    if (v.trim().length < 5) {
      setHits([]);
      setOpen(false);
      return;
    }
    // wait for a pause in typing, so each keystroke is not a search
    timer.current = window.setTimeout(async () => {
      const ctl = new AbortController();
      search.current = ctl;
      try {
        const found = await searchAddresses(v, ctl.signal);
        if (ctl.signal.aborted) return;
        setHits(found);
        setActive(0);
        setOpen(found.length > 0);
      } catch {
        if (!ctl.signal.aborted) setNote("Address search is not available. Type the address in.");
      }
    }, 350);
  }

  async function pick(hit: AddressHit) {
    window.clearTimeout(timer.current);
    search.current?.abort();
    setOpen(false);
    onType(hit.street);
    setNote("Filling in the rest");
    const ctl = new AbortController();
    pickAbort.current = ctl;
    const fill = await addressDetails(hit, ctl.signal);
    if (ctl.signal.aborted) return;
    onPick(fill);
    setNote("Filled in from the address. Check it before you save.");
  }

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        {...noAutofill}
        value={value}
        placeholder={placeholder}
        className={field}
        onChange={(e) => type(e.target.value)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            void pick(hits[active]);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label="Addresses" className="absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-xl" data-lenis-prevent>
          {hits.map((h, i) => (
            <li
              key={h.label}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // before the box loses focus and closes the list
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                void pick(h);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-lg px-3 py-2.5 text-sm font-normal ${i === active ? "bg-tint" : ""}`}
            >
              {h.label}
            </li>
          ))}
          <li role="presentation" className="px-3 pb-1 pt-2 text-[11px] font-normal text-ink-soft">
            NSW Spatial Services and OpenStreetMap
          </li>
        </ul>
      )}
      {note && (
        <span role="status" className="mt-1 block text-xs font-normal text-ink-soft">
          {note}
        </span>
      )}
    </div>
  );
}
