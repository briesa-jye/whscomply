"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { field } from "./ui";

export type MultiOption = { id: string; label: string; sub?: string };

/**
 * A dropdown that picks several things, with a search box for when there are many.
 * Picked items show as chips that can be removed. For forms that read FormData, each picked one submits a hidden input
 * named `${prefix}${id}` with the value "on", the same as the tick boxes it replaces.
 */
export function MultiSelect({
  options,
  prefix,
  defaultSelected = [],
  value,
  onChange,
  placeholder = "Search and choose",
  label,
  noun = "item",
  max = 4,
}: {
  options: MultiOption[];
  prefix?: string;
  defaultSelected?: string[];
  value?: string[];
  onChange?: (ids: string[]) => void;
  placeholder?: string;
  label: string;
  noun?: string;
  /** how many chips to show before "+ more" */
  max?: number;
}) {
  const [inner, setInner] = useState<string[]>(defaultSelected);
  const picked = value ?? inner;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number } | null>(null);
  const id = useId();
  const set = (ids: string[]) => {
    setInner(ids);
    onChange?.(ids);
  };
  const toggle = (k: string) => set(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? options.filter((o) => `${o.label} ${o.sub ?? ""}`.toLowerCase().includes(n)) : options;
  }, [options, q]);
  const chosen = options.filter((o) => picked.includes(o.id));

  useLayoutEffect(() => {
    if (!open || !box.current) return;
    const place = () => {
      const r = box.current!.getBoundingClientRect();
      setRect({ left: r.left, top: r.bottom + 4, width: r.width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (box.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
      setQ("");
    };
    document.addEventListener("mousedown", down);
    return () => document.removeEventListener("mousedown", down);
  }, [open]);

  return (
    <div>
      {prefix !== undefined && picked.map((k) => <input key={k} type="hidden" name={`${prefix}${k}`} value="on" />)}
      <div
        ref={box}
        onClick={() => {
          setOpen(true);
          input.current?.focus();
        }}
        className={`${field} flex min-h-[2.75rem] cursor-text flex-wrap items-center gap-1.5 !py-1.5`}
      >
        {chosen.slice(0, max).map((o) => (
          <span key={o.id} className="flex items-center gap-1 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold">
            <span className="max-w-[12rem] truncate">{o.label}</span>
            <button type="button" aria-label={`Remove ${o.label}`} onClick={(e) => { e.stopPropagation(); toggle(o.id); }} className="text-ink-soft hover:text-ink">×</button>
          </span>
        ))}
        {chosen.length > max && <span className="rounded-full bg-tint px-2.5 py-1 text-xs font-semibold">+{chosen.length - max} more</span>}
        <input
          ref={input}
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          autoComplete="off"
          value={q}
          placeholder={chosen.length ? "" : placeholder}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) { e.stopPropagation(); setOpen(false); setQ(""); }
            else if (e.key === "Backspace" && !q && picked.length) set(picked.slice(0, -1));
            else if (e.key === "Enter") { e.preventDefault(); if (open && q && shown[0]) { toggle(shown[0].id); setQ(""); } }
          }}
          className="min-w-[8rem] flex-1 bg-transparent text-sm outline-none"
        />
        <span aria-hidden="true" className="ml-auto text-xs text-ink-soft">{picked.length ? `${picked.length} chosen` : ""}</span>
      </div>
      {open && rect &&
        createPortal(
          <div ref={list} id={`${id}-list`} role="listbox" aria-multiselectable="true" style={{ left: rect.left, top: rect.top, width: rect.width }} className="fixed z-[200] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs font-semibold">
              <span className="text-ink-soft">{shown.length} {noun}{shown.length === 1 ? "" : "s"}{q ? " match" : ""}</span>
              <span className="flex gap-3">
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => set([...new Set([...picked, ...shown.map((o) => o.id)])])} className="underline">{q ? "Choose these" : "Choose all"}</button>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => set(q ? picked.filter((k) => !shown.some((o) => o.id === k)) : [])} className="underline">Clear</button>
              </span>
            </div>
            <ul className="max-h-64 overflow-auto p-1.5">
              {shown.map((o) => {
                const on = picked.includes(o.id);
                return (
                  <li key={o.id} role="option" aria-selected={on}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => toggle(o.id)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm hover:bg-tint">
                      <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${on ? "border-ink bg-ink text-surface" : "border-line"}`}>{on ? "✓" : ""}</span>
                      <span className="min-w-0 flex-1 truncate font-semibold">{o.label}</span>
                      {o.sub && <span className="shrink-0 truncate text-xs text-ink-soft">{o.sub}</span>}
                    </button>
                  </li>
                );
              })}
              {!shown.length && <li className="px-2.5 py-3 text-sm text-ink-soft">No {noun} matches.</li>}
            </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
