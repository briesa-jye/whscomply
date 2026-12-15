"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon, type IconName } from "../Icons";
import { useStore } from "./DemoStore";
import { Modal } from "./Modal";
import { pickPhotos, takePhoto } from "./PhotoCapture";
import { NoteModal } from "./SiteNotes";

/** The phone layout's bottom navigation and the quick-add sheet behind its camera button. Below the large breakpoint only. */

const LEFT: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Home", icon: "grid" },
  { href: "/dashboard/projects", label: "Projects", icon: "building" },
];
const RIGHT: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard/photos", label: "Photos", icon: "image" },
  { href: "/dashboard/more", label: "More", icon: "menu" },
];

const isTab = (path: string, href: string) => (href === "/dashboard" ? path === href : path.startsWith(href));

export function MobileTabBar() {
  const path = usePathname();
  const [adding, setAdding] = useState(false);
  // the Assistant is a full-screen chat with its own controls
  if (path.startsWith("/dashboard/assistant")) return null;

  const onATab = [...LEFT, ...RIGHT].some((t) => t.href !== "/dashboard/more" && isTab(path, t.href));
  const active = (t: { href: string }) => (t.href === "/dashboard/more" ? path.startsWith("/dashboard/more") || !onATab : isTab(path, t.href));

  const Tab = ({ t }: { t: (typeof LEFT)[number] }) => {
    const on = active(t);
    return (
      <li>
        <Link
          href={t.href}
          aria-current={on ? "page" : undefined}
          className={`flex min-h-[4.5rem] flex-col items-center justify-center gap-1 text-xs font-semibold ${on ? "text-ink" : "text-ink-soft"}`}
        >
          <span className={`flex h-9 w-16 items-center justify-center rounded-full transition-colors ${on ? "bg-accent/30" : ""}`}>
            <Icon name={t.icon} className="h-7 w-7" />
          </span>
          {t.label}
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-1 shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.18)] backdrop-blur lg:hidden print:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-end">
          {LEFT.map((t) => (
            <Tab key={t.href} t={t} />
          ))}
          <li className="flex justify-center">
            <button
              type="button"
              onClick={() => setAdding(true)}
              aria-label="Add: take a photo, report an incident and more"
              className="-mt-8 flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-accent text-ink shadow-lg ring-4 ring-surface active:scale-95"
            >
              <Icon name="camera" className="h-8 w-8" />
            </button>
          </li>
          {RIGHT.map((t) => (
            <Tab key={t.href} t={t} />
          ))}
        </ul>
      </nav>
      {adding && <QuickAdd onClose={() => setAdding(false)} />}
    </>
  );
}

/** The things people do on site, one tap away. */
export function QuickAdd({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [writing, setWriting] = useState(false);
  const base = "flex flex-col rounded-2xl border p-4 text-left text-sm font-bold";
  const tile = `${base} min-h-24 items-start justify-between border-line bg-surface active:bg-tint`;
  const wide = `${base} col-span-2 flex-row items-center justify-start gap-3`;
  const links: { href: string; label: string; icon: IconName }[] = [
    { href: "/dashboard/incidents?new=1", label: "Report an incident", icon: "alert" },
    { href: "/dashboard/hazards?new=1", label: "Hazard or near miss", icon: "alert" },
    { href: "/dashboard/defects?new=1", label: "Log a defect", icon: "pencil" },
    { href: "/dashboard/diary?new=1", label: "Site diary entry", icon: "book" },
    { href: "/dashboard/inspections?new=1", label: "Start an inspection", icon: "clipboard" },
    ...(s.settings.modules?.environment ? [{ href: "/dashboard/environment/capture", label: "Record a waste load", icon: "leaf" as IconName }] : []),
  ];
  if (writing) return <NoteModal onClose={onClose} />;
  return (
    <Modal title="Add to site" sub="What are you doing?" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => {
            onClose();
            takePhoto();
          }}
          className={`${wide} min-h-20 border-accent bg-accent/15 active:bg-accent/25`}
        >
          <Icon name="camera" className="h-7 w-7" /> Take a photo
        </button>
        <button type="button" onClick={() => setWriting(true)} className={`${wide} min-h-16 border-line bg-surface active:bg-tint`}>
          <Icon name="pencil" className="h-6 w-6" /> Write a note or update
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            pickPhotos();
          }}
          className={`${wide} min-h-16 border-line bg-surface active:bg-tint`}
        >
          <Icon name="image" className="h-6 w-6" /> Choose from your photos
        </button>
        {links.map((l) => (
          <Link key={l.href} href={l.href} onClick={onClose} className={tile}>
            <Icon name={l.icon} className="h-6 w-6" />
            {l.label}
          </Link>
        ))}
      </div>
    </Modal>
  );
}

/** Four things people do most on site, as large tiles at the top of Home on a phone. */
export function QuickActionsRow() {
  const [writing, setWriting] = useState(false);
  const item = "flex w-full flex-col items-center gap-1.5 text-center text-xs font-semibold leading-tight";
  const tile = "flex h-[3.75rem] w-[3.75rem] items-center justify-center rounded-[20px] bg-surface shadow-[0_1px_3px_rgba(20,24,35,0.1)]";
  return (
    <ul className="mb-5 grid grid-cols-4 gap-2 lg:hidden" aria-label="Quick actions">
      <li>
        <button type="button" onClick={takePhoto} className={item}>
          <span className="flex h-[3.75rem] w-[3.75rem] items-center justify-center rounded-[20px] bg-accent text-ink shadow-md">
            <Icon name="camera" className="h-7 w-7" />
          </span>
          Photo
        </button>
      </li>
      <li>
        <button type="button" onClick={() => setWriting(true)} className={item}>
          <span className={tile}>
            <Icon name="book" className="h-7 w-7" />
          </span>
          Note
        </button>
        {writing && <NoteModal onClose={() => setWriting(false)} />}
      </li>
      {[
        { href: "/dashboard/incidents?new=1", label: "Incident", icon: "alert" as IconName },
        { href: "/dashboard/defects?new=1", label: "Defect", icon: "pencil" as IconName },
      ].map((l) => (
        <li key={l.href}>
          <Link href={l.href} className={item}>
            <span className={tile}>
              <Icon name={l.icon} className="h-7 w-7" />
            </span>
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
