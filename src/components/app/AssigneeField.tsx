"use client";

import { useId, useMemo, useRef, useState, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { me } from "@/lib/data";
import { useScope } from "./DemoStore";
import { field } from "./ui";

type Option = { label: string; sub: string; group: "Staff" | "Subcontractors" | "Their people" };

/**
 * A text box that suggests your own staff, your subcontractor companies and the people who work for them as you type.
 * Picking one stores the exact name, which is how a subcontractor's portal finds what was given to them.
 * Anything else typed is kept as typed, for people outside your lists.
 */
export function AssigneeField({
  value,
  onChange,
  name,
  defaultValue,
  placeholder = "Search staff and subcontractors",
  required,
  label,
  autoFocus,
}: {
  value?: string;
  onChange?: (v: string) => void;
  /** for forms that read FormData */
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  label?: string;
  autoFocus?: boolean;
}) {
  const s = useScope();
  const [inner, setInner] = useState(defaultValue ?? "");
  const text = value ?? inner;
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const [rect, setRect] = useState<{ left: number; top: number; width: number } | null>(null);
  const id = useId();

  const options = useMemo<Option[]>(() => {
    const out: Option[] = [];
    const seen = new Set<string>();
    const push = (o: Option) => {
      if (!o.label || seen.has(o.label)) return;
      seen.add(o.label);
      out.push(o);
    };
    push({ label: me.name, sub: "You", group: "Staff" });
    for (const m of s.members) push({ label: m.name, sub: m.role, group: "Staff" });
    for (const p of s.projects) push({ label: p.manager, sub: "Site manager", group: "Staff" });
    for (const w of s.workers) if (w.company === "own") push({ label: w.name, sub: w.role, group: "Staff" });
    for (const c of s.subs) push({ label: c.name, sub: c.trade, group: "Subcontractors" });
    for (const c of s.subs) {
      if (c.contact) push({ label: c.contact, sub: `${c.name}, contact`, group: "Their people" });
      for (const w of s.workers) if (w.company === c.id) push({ label: w.name, sub: `${c.name}, ${w.role}`, group: "Their people" });
    }
    return out;
  }, [s.projects, s.workers, s.subs, s.members]);

  const q = text.trim().toLowerCase();
  const shown = (q ? options.filter((o) => `${o.label} ${o.sub}`.toLowerCase().includes(q) && o.label.toLowerCase() !== q) : options).slice(0, 40);
  const exact = options.find((o) => o.label.toLowerCase() === q);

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

  const set = (v: string) => {
    setInner(v);
    onChange?.(v);
  };
  const pick = (o: Option) => {
    set(o.label);
    setOpen(false);
  };

  const groups = (["Staff", "Subcontractors", "Their people"] as const)
    .map((g) => ({ g, items: shown.filter((o) => o.group === g) }))
    .filter((x) => x.items.length);

  return (
    <>
      <input
        ref={box}
        name={name}
        required={required}
        autoFocus={autoFocus}
        aria-label={label}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        autoComplete="off"
        className={field}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          set(e.target.value);
          setOpen(true);
          setAt(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setAt((i) => Math.min(shown.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAt((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter" && open && shown[at]) {
            e.preventDefault();
            pick(shown[at]);
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {exact && <p className="mt-1 text-xs text-ink-soft">{exact.sub}. They can see this in their portal.</p>}
      {!exact && q && !open && <p className="mt-1 text-xs text-ink-soft">Not in your staff or subcontractors, so it is saved as typed and no one will see it in a portal.</p>}
      {open && rect && (shown.length > 0 || q) &&
        createPortal(
          <ul id={`${id}-list`} role="listbox" style={{ left: rect.left, top: rect.top, width: rect.width }} className="fixed z-[200] max-h-72 overflow-auto rounded-2xl border border-line bg-surface p-1.5 shadow-2xl">
            {groups.map(({ g, items }) => (
              <li key={g} role="presentation">
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">{g}</p>
                <ul role="presentation">
                  {items.map((o) => {
                    const i = shown.indexOf(o);
                    return (
                      <li key={o.label} role="option" aria-selected={i === at}>
                        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setAt(i)} className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-sm ${i === at ? "bg-tint" : ""}`}>
                          <span className="truncate font-semibold">{o.label}</span>
                          <span className="shrink-0 truncate text-xs text-ink-soft">{o.sub}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
            {!shown.length && <li className="px-2.5 py-2 text-sm text-ink-soft">No match. It will be saved as typed.</li>}
          </ul>,
          document.body,
        )}
    </>
  );
}
