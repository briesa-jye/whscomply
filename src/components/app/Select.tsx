"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "../Icons";

/**
 * The platform's dropdown. A drop-in for the native <select>: same props, same <option> and <optgroup> children, and
 * onChange gets an event whose target.value is the chosen value. A hidden native select sits underneath, so forms still
 * submit it by name, `required` still validates, and form.reset() still works.
 */

type Opt = { value: string; label: string; disabled: boolean; group?: string };

const textOf = (n: ReactNode): string => {
  if (n === null || n === undefined || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(textOf).join("");
  if (isValidElement(n)) return textOf((n.props as { children?: ReactNode }).children);
  return "";
};

function collect(children: ReactNode, group: string | undefined, out: Opt[]) {
  Children.forEach(children, (c) => {
    if (!isValidElement(c)) return;
    const el = c as ReactElement<{
      value?: string | number;
      disabled?: boolean;
      label?: string;
      children?: ReactNode;
    }>;
    if (el.type === Fragment) return collect(el.props.children, group, out);
    if (el.type === "optgroup") return collect(el.props.children, el.props.label ?? "", out);
    if (el.type === "option") {
      const label = textOf(el.props.children);
      out.push({
        value: el.props.value !== undefined ? String(el.props.value) : label,
        label,
        disabled: !!el.props.disabled,
        group,
      });
    }
  });
}

/** Layout classes belong on the wrapper so the dropdown sits where a select would; the rest style the button. */
const LAYOUT = /^!?(?:[a-z0-9]+:)*(?:-?m[trblxy]?|w|min-w|max-w|flex|grow|shrink|self|col-span|order|justify-self)(?:-|$)/;
function splitClass(cn: string | undefined) {
  const wrap: string[] = [];
  const btn: string[] = [];
  for (const t of (cn ?? "").split(/\s+/).filter(Boolean)) (LAYOUT.test(t) ? wrap : btn).push(t);
  return { wrap: wrap.join(" "), btn: btn.join(" ") };
}

type Props = ComponentPropsWithoutRef<"select">;

export function Select({
  children,
  className,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  id,
  autoFocus,
  ...aria
}: Props) {
  const opts = useMemo(() => {
    const out: Opt[] = [];
    collect(children, undefined, out);
    return out;
  }, [children]);

  const firstValue = opts[0]?.value ?? "";
  const initial = defaultValue !== undefined ? String(defaultValue) : firstValue;
  const controlled = value !== undefined;
  const [inner, setInner] = useState<string>(initial);
  const current = controlled ? String(value) : inner;
  const selected = opts.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState({ left: 0, top: 0, minWidth: 0, up: false });
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const searchable = opts.length > 7;
  const needle = q.trim().toLowerCase();
  const matches = (o: Opt) => !needle || o.label.toLowerCase().includes(needle);
  const native = useRef<HTMLSelectElement>(null);
  const uid = useId();
  const typed = useRef({ text: "", t: 0 });

  // form.reset() puts an uncontrolled dropdown back to its starting choice
  useEffect(() => {
    const form = native.current?.form;
    if (!form || controlled) return;
    const onReset = () => window.setTimeout(() => setInner(initial), 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [controlled, initial]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) btn.current?.focus();
  }, []);

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const up = window.innerHeight - r.bottom < 280 && r.top > window.innerHeight - r.bottom;
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8)),
      top: up ? r.top - 6 : r.bottom + 6,
      minWidth: r.width,
      up,
    });
  };

  const openList = () => {
    if (disabled || !opts.length) return;
    place();
    setQ("");
    const i = opts.findIndex((o) => o.value === current);
    setActive(i >= 0 ? i : Math.max(0, opts.findIndex((o) => !o.disabled)));
    setOpen(true);
  };

  const choose = (i: number) => {
    const o = opts[i];
    if (!o || o.disabled) return;
    if (!controlled) setInner(o.value);
    onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } } as unknown as ChangeEvent<HTMLSelectElement>);
    close();
  };

  // close on an outside click, on scroll elsewhere and on resize
  useEffect(() => {
    if (!open) return;
    (list.current?.querySelector<HTMLElement>("input") ?? list.current)?.focus({ preventScroll: true });
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    const scroll = (e: Event) => {
      if (list.current && e.target instanceof Node && list.current.contains(e.target)) return;
      setOpen(false);
    };
    const resize = () => setOpen(false);
    document.addEventListener("mousedown", down);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", resize);
    return () => {
      document.removeEventListener("mousedown", down);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const step = (from: number, dir: 1 | -1) => {
    for (let n = 1; n <= opts.length; n++) {
      const i = (from + dir * n + opts.length * 2) % opts.length;
      if (!opts[i].disabled && matches(opts[i])) return i;
    }
    return from;
  };

  const onListKey = (e: ReactKeyboardEvent) => {
    const inSearch = (e.target as HTMLElement).tagName === "INPUT";
    if (inSearch && (e.key === " " || e.key === "Home" || e.key === "End" || (e.key.length === 1 && !e.metaKey && !e.ctrlKey))) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => step(a, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => step(a, -1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(step(-1, 1));
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(step(opts.length, -1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (!searchable && e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      // typing a few letters jumps to the matching choice
      const now = e.timeStamp;
      typed.current.text = now - typed.current.t > 700 ? e.key.toLowerCase() : typed.current.text + e.key.toLowerCase();
      typed.current.t = now;
      const i = opts.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
      if (i >= 0) setActive(i);
    }
  };

  const onBtnKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openList();
    }
  };

  const { wrap, btn: btnClass } = splitClass(className);
  const placeholder = !selected || selected.value === "";
  let lastGroup: string | undefined;

  return (
    <div className={`relative ${wrap}`}>
      {/* aria-invalid is kept on the button so the forms' red error border (aria-[invalid=true]) still applies to it */}
      {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
      <button
        ref={btn}
        type="button"
        id={id}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${uid}-list` : undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        aria-describedby={aria["aria-describedby"]}
        aria-invalid={aria["aria-invalid"]}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={onBtnKey}
        className={`flex w-full items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-50 ${btnClass}`}
      >
        <span className={`min-w-0 flex-1 truncate ${placeholder ? "text-ink-soft" : ""}`}>
          {selected ? selected.label || " " : " "}
        </span>
        <svg
          viewBox="0 0 12 12"
          className={`h-3 w-3 shrink-0 text-ink-soft transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M2.5 4.5L6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/* the form's real value, kept in step. It stays off screen but present, so forms and validation keep working. */}
      <select
        ref={native}
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        required={required}
        disabled={disabled}
        value={opts.some((o) => o.value === current) ? current : firstValue}
        onChange={() => {}}
        className="pointer-events-none absolute bottom-0 left-0 h-px w-px opacity-0"
      >
        {children}
      </select>

      {open &&
        createPortal(
          <div
            ref={list}
            tabIndex={-1}
            onKeyDown={onListKey}
            style={{
              position: "fixed",
              left: pos.left,
              top: pos.up ? undefined : pos.top,
              bottom: pos.up ? window.innerHeight - pos.top : undefined,
              minWidth: Math.max(pos.minWidth, searchable ? 240 : 0),
              maxWidth: "min(28rem, calc(100vw - 1rem))",
            }}
            className="z-[90] w-max overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl outline-none"
          >
          {searchable && (
            <div className="border-b border-line p-2">
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  const n = e.target.value.trim().toLowerCase();
                  const f = opts.findIndex((o) => !o.disabled && (!n || o.label.toLowerCase().includes(n)));
                  if (f >= 0) setActive(f);
                }}
                placeholder="Search"
                aria-label="Search the list"
                autoComplete="off"
                className="w-full rounded-lg bg-tint px-3 py-2 text-sm outline-none placeholder:text-ink-soft"
              />
            </div>
          )}
          <ul
            id={`${uid}-list`}
            role="listbox"
            aria-activedescendant={`${uid}-o${active}`}
            aria-label={aria["aria-label"]}
            className="max-h-64 overflow-y-auto py-1"
          >
            {opts.map((o, i) => {
              if (!matches(o)) return null;
              const header = o.group !== undefined && o.group !== lastGroup ? o.group : null;
              lastGroup = o.group;
              return (
                <Fragment key={`${i}-${o.value}`}>
                  {header !== null && header !== "" && (
                    <li role="presentation" className="px-4 pb-1 pt-2.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                      {header}
                    </li>
                  )}
                  <li
                    id={`${uid}-o${i}`}
                    data-i={i}
                    role="option"
                    aria-selected={o.value === current}
                    aria-disabled={o.disabled || undefined}
                    onMouseEnter={() => !o.disabled && setActive(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(i)}
                    className={`flex cursor-pointer items-center gap-3 px-4 py-2 text-sm ${
                      o.disabled ? "cursor-not-allowed text-ink-soft opacity-50" : i === active ? "bg-tint" : ""
                    } ${o.value === current ? "font-semibold" : ""}`}
                  >
                    <span className="min-w-0 flex-1">{o.label || " "}</span>
                    {o.value === current && <Icon name="check" className="h-4 w-4 shrink-0" />}
                  </li>
                </Fragment>
              );
            })}
            {needle && !opts.some(matches) && <li role="presentation" className="px-4 py-3 text-sm text-ink-soft">Nothing matches.</li>}
          </ul>
          </div>,
          document.body,
        )}
    </div>
  );
}
