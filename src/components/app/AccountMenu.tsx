"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOutToAccount } from "@/lib/supabase/client";
import { isCloud } from "./DemoStore";
import { Icon, type IconName } from "../Icons";

export type AccountMenuLink = { href: string; label: string; icon: IconName };

/** The circle with your initials in the top right. Click it for who you are, your account and sign out. */
export function AccountMenu({
  name,
  initials,
  email,
  role,
  account,
  links,
  actions = [],
  note,
}: {
  name: string;
  initials: string;
  email?: string;
  role: string;
  /** the business this login belongs to */
  account: string;
  links: AccountMenuLink[];
  /** things that do something rather than go somewhere */
  actions?: { label: string; icon: IconName; onClick: () => void }[];
  /** a line of small print at the foot of the menu */
  note?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={`Account menu for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 w-10 items-center justify-center rounded-full bg-accent/20 text-xs font-bold text-ink transition-colors hover:bg-accent/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          open ? "ring-2 ring-accent" : ""
        }`}
      >
        {initials}
      </button>

      {open && (
        <div
          role="menu"
          className="fixed inset-x-4 top-[4.25rem] z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[19rem]"
        >
          <div className="flex items-center gap-3 border-b border-line px-5 py-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/20 text-sm font-bold">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-extrabold">{name}</p>
              {email && <p className="truncate text-xs text-ink-soft">{email}</p>}
              <p className="truncate text-xs font-semibold text-ink-soft">{role}</p>
            </div>
          </div>

          <div className="border-b border-line px-5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">Account</p>
            <p className="mt-0.5 truncate text-sm font-bold">{account}</p>
          </div>

          <div className="p-2">
            {links.map((l) => (
              <Link
                key={l.href + l.label}
                href={l.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-tint hover:text-ink"
              >
                <Icon name={l.icon} className="h-[18px] w-[18px]" />
                {l.label}
              </Link>
            ))}
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  a.onClick();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold text-ink-soft transition-colors hover:bg-tint hover:text-ink"
              >
                <Icon name={a.icon} className="h-[18px] w-[18px]" />
                {a.label}
              </button>
            ))}
          </div>

          <div className="border-t border-line p-2">
            {isCloud() && (
              <Link href="/delete-account" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-tint hover:text-ink">
                <Icon name="logout" className="h-[18px] w-[18px]" /> Delete my account
              </Link>
            )}
            <Link
              href="/login"
              role="menuitem"
              onClick={(e) => {
                if (!isCloud()) return;
                e.preventDefault();
                void signOutToAccount();
              }}
              className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:bg-tint hover:text-ink"
            >
              <Icon name="logout" className="h-[18px] w-[18px]" /> Sign out
            </Link>
          </div>
          {note && <p className="border-t border-line bg-tint/60 px-5 py-2.5 text-[11px] leading-snug text-ink-soft">{note}</p>}
        </div>
      )}
    </div>
  );
}
