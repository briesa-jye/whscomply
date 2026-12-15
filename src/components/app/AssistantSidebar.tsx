"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  deleteChat,
  newChat,
  readState,
  renameChat,
  runningChat,
  selectChat,
  serverRunningChat,
  serverState,
  subscribeChat,
  type Conversation,
} from "@/app/dashboard/assistant/chatStore";
import { me } from "@/lib/data";
import { myRole } from "@/lib/roles";
import { useStore } from "./DemoStore";
import { Icon } from "../Icons";
import { Avatar } from "./ui";

const DAY = 86_400_000;

/** The start of today, as an external value that only changes at midnight. */
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const subscribeDay = (cb: () => void) => {
  const t = window.setInterval(cb, 60_000);
  return () => window.clearInterval(t);
};

/** Groups chats the way Claude does: Today, Yesterday, the last week, then older. */
function group(list: Conversation[], today: number) {
  const buckets: [string, Conversation[]][] = [
    ["Today", []],
    ["Yesterday", []],
    ["Previous 7 days", []],
    ["Earlier", []],
  ];
  for (const c of [...list].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const d = new Date(c.updatedAt);
    d.setHours(0, 0, 0, 0);
    const t = d.getTime();
    buckets[t >= today ? 0 : t >= today - DAY ? 1 : t >= today - 7 * DAY ? 2 : 3][1].push(c);
  }
  return buckets.filter(([, l]) => l.length);
}

/**
 * The sidebar while the Assistant is open: it replaces the usual navigation with the history of chats,
 * and "Exit assistant mode" at the top puts the navigation back.
 */
export function AssistantSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { members } = useStore();
  const st = useSyncExternalStore(subscribeChat, readState, serverState);
  const working = useSyncExternalStore(subscribeChat, runningChat, serverRunningChat);
  const [q, setQ] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const box = useRef<HTMLDivElement>(null);

  const today = useSyncExternalStore(subscribeDay, startOfToday, () => 0);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // a chat appears in the history once it has something in it
    const used = st.conversations.filter((c) => c.messages.length > 0);
    return needle ? used.filter((c) => c.title.toLowerCase().includes(needle)) : used;
  }, [st.conversations, q]);
  const groups = useMemo(() => group(filtered, today), [filtered, today]);

  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setMenu(null);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
    };
  }, [menu]);

  const finishRename = (id: string, save: boolean) => {
    if (save) renameChat(id, draft);
    setRenaming(null);
  };

  return (
    <div className="sidebar-swap flex h-full min-h-0 flex-col" ref={box}>
      <Link href="/dashboard" className="flex h-16 shrink-0 items-center px-5" onClick={onNavigate}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="WHSCOMPLY" width={427} height={63} className="h-6 w-auto" />
      </Link>

      <div className="space-y-2 px-3">
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-semibold hover:bg-tint"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
          Exit assistant mode
        </Link>
        <button
          type="button"
          onClick={() => {
            newChat();
            setQ("");
            onNavigate?.();
          }}
          className="flex w-full items-center gap-2 rounded-xl bg-accent/20 px-3.5 py-2.5 text-sm font-semibold hover:bg-accent/30"
        >
          <Icon name="plus" className="h-4 w-4" />
          New chat
        </button>
      </div>

      <div className="mt-3 px-3">
        <label className="flex items-center gap-2 rounded-xl bg-tint/70 px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
          <Icon name="search" className="h-4 w-4 shrink-0" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
          />
        </label>
      </div>

      <nav aria-label="Chat history" data-lenis-prevent className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
        {groups.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-ink-soft">
            {q ? "No chats match." : "Your chats appear here. Ask the assistant something to start one."}
          </p>
        ) : (
          groups.map(([label, list]) => (
            <div key={label} className="mb-3">
              <p className="px-3 pb-1.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{label}</p>
              <ul className="space-y-0.5">
                {list.map((c) => {
                  const active = c.id === st.activeId;
                  return (
                    <li key={c.id} className="group relative">
                      {renaming === c.id ? (
                        <input
                          autoFocus
                          onFocus={(e) => e.target.select()}
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onBlur={() => finishRename(c.id, true)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") finishRename(c.id, true);
                            if (e.key === "Escape") finishRename(c.id, false);
                          }}
                          aria-label="Chat name"
                          className="w-full rounded-xl border border-ink bg-bg px-3 py-2 text-sm"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              selectChat(c.id);
                              onNavigate?.();
                            }}
                            aria-current={active ? "true" : undefined}
                            className={`flex w-full items-center gap-2 rounded-xl py-2 pl-3 pr-9 text-left text-sm transition-colors ${
                              active ? "bg-accent/20 font-semibold" : "hover:bg-tint"
                            }`}
                          >
                            <span className="min-w-0 flex-1 truncate">{c.title}</span>
                            {working === c.id && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent" title="Working" />}
                          </button>
                          <button
                            type="button"
                            aria-label={`Options for ${c.title}`}
                            aria-haspopup="menu"
                            aria-expanded={menu === c.id}
                            onClick={() => setMenu(menu === c.id ? null : c.id)}
                            className={`absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-ink-soft hover:bg-line hover:text-ink focus:opacity-100 ${
                              menu === c.id ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-lg:opacity-100"
                            }`}
                          >
                            <span aria-hidden="true" className="text-base font-bold leading-none">
                              ⋯
                            </span>
                          </button>
                          {menu === c.id && (
                            <div role="menu" className="absolute right-1.5 top-full z-20 mt-1 w-40 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenu(null);
                                  setDraft(c.title);
                                  setRenaming(c.id);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-tint"
                              >
                                <Icon name="pencil" className="h-3.5 w-3.5" /> Rename
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenu(null);
                                  if (window.confirm(`Delete "${c.title}"? This cannot be undone.`)) deleteChat(c.id);
                                }}
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-tint"
                              >
                                <Icon name="close" className="h-3.5 w-3.5" /> Delete
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </nav>

      <div className="m-3 shrink-0 rounded-xl border border-line bg-surface p-3">
        <div className="flex items-center gap-3">
          <Avatar initials={me.initials} tone={0} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{me.name}</p>
            <p className="truncate text-xs text-ink-soft">{myRole(members)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
