"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { Card, Segmented } from "@/components/app/ui";
import { initialsOf, me } from "@/lib/data";
import { prepareImage, saveAttachment, type Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { append, canSee, keyOf, markRead, newestFirst, sendable, targetOf, threadFor, unreadIn, unreadTotal, type Message, type Target, type Thread, type Viewer } from "@/lib/messages";
import { money } from "@/lib/quotes";
import { tenderState } from "@/lib/tenders";

export type Side = "builder" | "sub" | "worker";
type Store = ReturnType<typeof useStore>;

const BASE: Record<Side, string> = { builder: "/dashboard/inbox", sub: "/portal/inbox", worker: "/me/inbox" };

const stamp = () => {
  const d = new Date();
  return `${todayISO()}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const day = (at: string) => (at.slice(0, 10) === todayISO() ? "Today" : fmtDate(at.slice(0, 10)));
const time = (at: string) => at.slice(11, 16);
const newId = () => `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Who is using this inbox, and which projects they are on. */
function readerOf(s: Store, side: Side): { viewer: Viewer; projects: string[] } {
  if (side === "sub") {
    const id = s.settings.subId ?? "s-apex";
    return { viewer: `sub:${id}`, projects: s.subs.find((x) => x.id === id)?.projects ?? [] };
  }
  if (side === "worker") {
    const id = s.settings.workerId ?? "";
    return { viewer: `worker:${id}`, projects: s.workers.find((x) => x.id === id)?.projects ?? [] };
  }
  return { viewer: "builder", projects: [] };
}

const openProjects = (s: Store) => s.projects.filter((p) => !p.closedAt);

/** Everyone who reads a project's channel: the office team, its subcontractors and its workers. */
function peopleOn(s: Store, projectId: string) {
  const team = s.members.filter((m) => !m.projects?.length || m.projects.includes(projectId)).map((m) => m.name);
  const subs = s.subs.filter((x) => x.projects.includes(projectId)).map((x) => x.name);
  const workers = s.workers.filter((w) => w.projects.includes(projectId) && !team.includes(w.name)).map((w) => w.name);
  return { team, subs, workers, total: team.length + subs.length + workers.length };
}

/** What a conversation is called, and the line under its name. Null when it points at something that is gone. */
function describe(s: Store, side: Side, t: Target): { title: string; sub: string } | null {
  if (t.kind === "project") {
    const p = s.projects.find((x) => x.id === t.ref);
    if (!p) return null;
    const n = peopleOn(s, p.id).total;
    return { title: p.name, sub: `Everyone on this project · ${n} ${n === 1 ? "person" : "people and businesses"}` };
  }
  // the other end of a direct conversation, seen from outside the office, is always the builder
  if (side !== "builder") return { title: s.settings.company.name, sub: "Your builder" };
  if (t.kind === "sub") {
    const x = s.subs.find((v) => v.id === t.ref);
    return x ? { title: x.name, sub: [x.trade, x.contact].filter(Boolean).join(" · ") } : null;
  }
  if (t.kind === "member") {
    const x = s.members.find((v) => v.id === t.ref);
    return x ? { title: x.name, sub: `Team · ${x.role}` } : null;
  }
  const x = s.workers.find((v) => v.id === t.ref);
  return x ? { title: x.name, sub: `Worker · ${x.role}` } : null;
}

function nameOf(s: Store, viewer: Viewer) {
  if (viewer === "builder") return me.name;
  const id = viewer.slice(viewer.indexOf(":") + 1);
  if (viewer.startsWith("worker:")) return s.workers.find((w) => w.id === id)?.name ?? "Worker";
  const sub = s.subs.find((x) => x.id === id);
  return sub?.contact ? `${sub.contact}, ${sub.name}` : (sub?.name ?? "Subcontractor");
}

/** Sends a message into a conversation, starting it if this is the first. */
export function useSendMessage() {
  const s = useStore();
  return useCallback(
    (to: Target, who: Viewer, text: string, extra?: { files?: Attachment[]; tenderId?: string }) => {
      if (!sendable(text, extra?.files)) return;
      const m: Message = { id: newId(), who, by: nameOf(s, who), text: text.trim(), at: stamp(), ...(extra?.files?.length ? { files: extra.files } : {}), ...(extra?.tenderId ? { tenderId: extra.tenderId } : {}) };
      const t = threadFor(s.threads, to);
      if (t) s.patch("threads", t.id, append(t, m));
      else s.add("threads", { ...to, ...append({ messages: [], seen: {} }, m) }, { area: "Quotes", projectId: to.kind === "project" ? to.ref : "", act: `started a conversation with ${describe(s, "builder", to)?.title ?? "someone"}`, to: "Sent" });
    },
    [s],
  );
}

/** The inbox button in the top bar, with how many messages are waiting. */
export function InboxButton({ side }: { side: Side }) {
  const s = useStore();
  const { viewer, projects } = readerOf(s, side);
  const n = s.ready ? unreadTotal(s.threads, viewer, projects) : 0;
  return (
    <Link href={BASE[side]} aria-label={`Inbox${n ? `, ${n} unread` : ""}`} title="Inbox" className="relative flex h-10 w-9 shrink-0 items-center justify-center rounded-full hover:bg-tint sm:w-10">
      {/* wrapped so the site's "arrow nudges on hover" rule leaves this icon where it is */}
      <span className="flex">
        <Icon name="chat" className="h-5 w-5" />
      </span>
      {n > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">{n}</span>}
    </Link>
  );
}

/** A round face for a person or business, a square one for a project. */
function Face({ name, project, className = "h-10 w-10 text-xs" }: { name: string; project?: boolean; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center font-bold tracking-wide ${project ? "rounded-xl bg-accent/20" : "rounded-full bg-gradient-to-br from-ink/[0.12] to-ink/[0.06]"} ${className}`}>
      {project ? <Icon name="building" className="h-[45%] w-[45%]" /> : initialsOf(name)}
    </span>
  );
}

/** A price request attached to a message, with where this business is up to with it. */
function RequestCard({ id, subId, side }: { id: string; subId: string; side: Side }) {
  const s = useStore();
  const t = s.tenders.find((x) => x.id === id);
  if (!t) return null;
  const mine = t.invites.find((i) => i.subId === subId);
  const open = tenderState(t, todayISO()) === "Open";
  const [dot, label] =
    mine?.status === "Priced" && mine.price !== undefined ? ["bg-emerald-500", `Priced ${money(mine.price)}`] : mine?.status === "Declined" ? ["bg-ink/30", "Not pricing"] : open ? ["bg-amber-500", `Due ${fmtDate(t.due)}`] : ["bg-ink/30", "Closed"];
  return (
    <Link href={side === "builder" ? `/dashboard/quotes/tenders/${t.id}` : "/portal/pricing"} className="group mt-1.5 block w-[19rem] max-w-full rounded-2xl border border-line bg-surface p-3.5 text-left transition-[border-color,box-shadow] hover:border-ink/30 hover:shadow-[0_8px_20px_-14px_oklch(0.2_0.02_255/0.5)]">
      <span className="flex items-center justify-between gap-2 text-[11px] font-medium text-ink-soft">
        <span>{t.trade} price request</span>
        <Icon name="arrow" className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="mt-1 block text-sm font-semibold leading-snug">{t.title}</span>
      <span className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2.5 text-xs font-medium text-ink-soft">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
        {label}
      </span>
    </Link>
  );
}

/** The message box: the words, anything attached, and send, in one piece. */
function Composer({ to, onSend }: { to: string; onSend: (text: string, files: Attachment[]) => void }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const ready = sendable(text, files) && !busy;

  const submit = () => {
    if (!ready) return;
    onSend(text, files);
    setText("");
    setFiles([]);
  };

  const add = async (list: FileList | null) => {
    const picked = Array.from(list ?? []);
    if (!picked.length) return;
    setErr("");
    setBusy(true);
    const saved: Attachment[] = [];
    try {
      for (const f of picked) saved.push(await saveAttachment(await prepareImage(f)));
    } catch (x) {
      setErr((x as Error).message || "Could not save that file.");
    }
    setFiles((now) => [...now, ...saved]);
    setBusy(false);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="px-4 pb-4 pt-2 sm:px-6"
    >
      {err && <p className="mb-2 text-xs font-medium text-red-700 dark:text-red-400">{err}</p>}
      <div className="rounded-2xl border border-line bg-surface shadow-[0_2px_10px_-6px_oklch(0.2_0.02_255/0.25)] transition-colors focus-within:border-ink/40">
        {files.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-3 pt-3">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-1.5 rounded-lg bg-ink/[0.06] py-1 pl-2.5 pr-1 text-xs font-medium">
                <span className="max-w-40 truncate">{f.name}</span>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((x) => x.id !== f.id))} className="flex h-5 w-5 items-center justify-center rounded-md text-ink-soft hover:bg-ink/10 hover:text-ink">
                  <Icon name="close" className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends, Shift and Enter makes a new line
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder={`Message ${to}`}
          aria-label={`Message ${to}`}
          className="block max-h-40 w-full resize-none bg-transparent px-4 pb-1 pt-3 text-sm outline-none [field-sizing:content] placeholder:text-ink-soft/70"
        />
        <div className="flex items-center gap-2 px-2 pb-2">
          <input ref={picker} type="file" multiple hidden onChange={(e) => void add(e.target.files).then(() => (e.target.value = ""))} />
          <button type="button" aria-label="Attach photos or files" title="Attach photos or files" disabled={busy} onClick={() => picker.current?.click()} className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-ink/[0.07] hover:text-ink disabled:opacity-40">
            <Icon name="clip" className="h-[18px] w-[18px]" />
          </button>
          <button type="submit" disabled={!ready} className="ml-auto rounded-lg bg-accent px-4 py-2 text-sm font-bold text-ink transition-[background-color,opacity] hover:bg-accent/85 disabled:bg-ink/[0.08] disabled:text-ink-soft">
            Send
          </button>
        </div>
      </div>
    </form>
  );
}

/** Pick who to write to: a project, someone in the team, a subcontractor or a worker. */
function NewMessage() {
  const s = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const needle = find.toLowerCase();
  const close = () => {
    setOpen(false);
    setFind("");
  };
  const groups: { label: string; items: (Target & { name: string; line: string })[] }[] = [
    { label: "Projects", items: openProjects(s).map((p) => ({ kind: "project", ref: p.id, name: p.name, line: `Message everyone · ${peopleOn(s, p.id).total} on it` })) },
    { label: "Team", items: s.members.filter((m) => m.name !== me.name).map((m) => ({ kind: "member", ref: m.id, name: m.name, line: m.role })) },
    { label: "Subcontractors", items: s.subs.map((x) => ({ kind: "sub", ref: x.id, name: x.name, line: x.trade })) },
    { label: "Workers", items: s.workers.filter((w) => !s.members.some((m) => m.name === w.name)).map((w) => ({ kind: "worker", ref: w.id, name: w.name, line: w.role })) },
  ];
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((i) => `${i.name} ${i.line} ${g.label}`.toLowerCase().includes(needle)) })).filter((g) => g.items.length);

  return (
    <div className="relative" onKeyDown={(e) => e.key === "Escape" && close()}>
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-bold text-bg transition-colors hover:bg-ink/85">
        <Icon name="pencil" className="h-3.5 w-3.5" /> New
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close" tabIndex={-1} className="fixed inset-0 z-30 cursor-default" onClick={close} />
          <div role="dialog" aria-label="New message" className="fixed inset-x-4 top-24 z-40 overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[20rem] md:left-0 md:right-auto">
            <label className="flex items-center gap-2 border-b border-line px-4">
              <Icon name="search" className="h-4 w-4 shrink-0 text-ink-soft" />
              <input autoFocus value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search people, businesses, projects" aria-label="Search who to message" className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-ink-soft/70" />
            </label>
            <div className="max-h-[min(24rem,55dvh)] overflow-y-auto p-1.5" data-lenis-prevent>
              {shown.map((g) => (
                <div key={g.label}>
                  <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">{g.label}</p>
                  <ul>
                    {g.items.map((i) => (
                      <li key={i.ref}>
                        <button
                          type="button"
                          onClick={() => {
                            close();
                            router.push(`${BASE.builder}/${keyOf(i)}`);
                          }}
                          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-ink/[0.05]"
                        >
                          <Face name={i.name} project={i.kind === "project"} className="h-8 w-8 text-[10px]" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{i.name}</span>
                            <span className="block truncate text-xs text-ink-soft">{i.line}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {shown.length === 0 && <p className="px-3 py-8 text-center text-sm text-ink-soft">Nobody by that name.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Conversation({ target, side, title, sub, back }: { target: Target; side: Side; title: string; sub: string; back: string }) {
  const s = useStore();
  const send = useSendMessage();
  const { viewer } = readerOf(s, side);
  const thread = threadFor(s.threads, target);
  const end = useRef<HTMLDivElement>(null);
  const count = thread?.messages.length ?? 0;
  const unread = thread ? unreadIn(thread, viewer) : 0;
  const group = target.kind === "project";
  const who = group ? peopleOn(s, target.ref) : null;

  const { patch } = s;
  useEffect(() => {
    if (thread && unread > 0) patch("threads", thread.id, markRead(thread, viewer));
  }, [thread, unread, patch, viewer]);
  useEffect(() => {
    const box = end.current?.parentElement?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-[4.5rem] shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6">
        <Link href={back} aria-label="All conversations" className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint md:hidden">
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
        </Link>
        <Face name={title} project={group} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-base font-extrabold tracking-tight">{title}</h2>
          <p className="truncate text-xs text-ink-soft" title={who ? [...who.team, ...who.subs, ...who.workers].join(", ") : undefined}>
            {sub}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
        {/* short conversations sit just above the message box, as in any chat */}
        <div className="flex min-h-full flex-col justify-end px-4 py-5 sm:px-6">
          {count === 0 && (
            <div className="m-auto max-w-xs text-center">
              <Face name={title} project={group} className="mx-auto h-14 w-14 text-base" />
              <p className="mt-3 text-sm font-semibold">{title}</p>
              <p className="mt-1 text-sm text-ink-soft">{group ? "Write here and everyone on the project can read it." : "No messages yet. Write the first one below."}</p>
            </div>
          )}
          {thread?.messages.map((m, i) => {
            const mine = m.who === viewer;
            const prev = thread.messages[i - 1];
            const next = thread.messages[i + 1];
            const newDay = !prev || prev.at.slice(0, 10) !== m.at.slice(0, 10);
            // messages from one person on one day read as one group
            const first = newDay || prev.who !== m.who;
            const last = !next || next.who !== m.who || next.at.slice(0, 10) !== m.at.slice(0, 10);
            return (
              <div key={m.id}>
                {newDay && (
                  <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-ink-soft">
                    <span className="h-px flex-1 bg-line" />
                    {day(m.at)}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}
                <div className={`flex gap-2.5 ${mine ? "justify-end" : ""} ${first ? "mt-3" : "mt-1"}`}>
                  {!mine && <span className="w-8 shrink-0 self-end">{last && <Face name={m.by} className="h-8 w-8 text-[10px]" />}</span>}
                  <div className={`flex min-w-0 max-w-[min(34rem,82%)] flex-col ${mine ? "items-end" : "items-start"}`}>
                    {first && !mine && <p className="mb-1 px-1 text-[11px] font-semibold text-ink-soft">{m.by}</p>}
                    {(m.text || m.files) && (
                      <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${mine ? "bg-accent/20" : "bg-ink/[0.06]"} ${mine && last ? "rounded-br-md" : ""} ${!mine && last ? "rounded-bl-md" : ""}`}>
                        {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                        {m.files && (
                          <div className={m.text ? "mt-2" : ""}>
                            <AttachmentStrip files={m.files} />
                          </div>
                        )}
                      </div>
                    )}
                    {m.tenderId && target.kind === "sub" && <RequestCard id={m.tenderId} subId={target.ref} side={side} />}
                    {last && <p className="mt-1 px-1 text-[11px] tabular-nums text-ink-soft/80">{time(m.at)}</p>}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={end} />
        </div>
      </div>

      <Composer to={title} onSend={(text, files) => send(target, viewer, text, { files })} />
    </div>
  );
}

const frame = "flex h-[calc(100dvh-10rem)] min-h-[30rem] overflow-hidden lg:h-[calc(100dvh-9rem)]";

/**
 * The inbox: conversations on the left, the open one on the right. The office can write to anyone; subcontractors and
 * workers see their conversation with the builder and the channels of their own projects.
 */
export function Inbox({ side, conversation }: { side: Side; conversation?: string }) {
  const s = useStore();
  const [find, setFind] = useState("");
  const [show, setShow] = useState<"all" | "unread">("all");
  if (!s.ready) return null;

  const { viewer, projects } = readerOf(s, side);
  const base = BASE[side];
  // conversations that are always listed, even before anyone has written
  const standing: Target[] =
    side === "builder"
      ? openProjects(s).map((p) => ({ kind: "project", ref: p.id }))
      : [{ kind: side, ref: viewer.slice(viewer.indexOf(":") + 1) }, ...openProjects(s).filter((p) => projects.includes(p.id)).map((p): Target => ({ kind: "project", ref: p.id }))];

  const wanted = conversation ? targetOf(conversation) : null;
  const asked = wanted && canSee(wanted, viewer, projects) && describe(s, side, wanted) ? wanted : null;

  const rows: { target: Target; thread?: Thread; title: string; sub: string }[] = [];
  const add = (target: Target, thread?: Thread) => {
    const d = describe(s, side, target);
    if (d && canSee(target, viewer, projects) && !rows.some((r) => keyOf(r.target) === keyOf(target))) rows.push({ target, thread, ...d });
  };
  newestFirst(s.threads).forEach((t) => add({ kind: t.kind, ref: t.ref }, t));
  standing.forEach((t) => add(t, threadFor(s.threads, t)));
  if (asked) add(asked, threadFor(s.threads, asked));

  const open = (asked && rows.find((r) => keyOf(r.target) === keyOf(asked))) || rows[0];
  const unread = (r: (typeof rows)[number]) => (r.thread ? unreadIn(r.thread, viewer) : 0);
  const unreadCount = rows.filter((r) => unread(r) > 0).length;
  const needle = find.toLowerCase();
  const listed = rows.filter((r) => (show === "all" || unread(r) > 0 || (asked && keyOf(r.target) === keyOf(asked))) && `${r.title} ${r.sub} ${r.thread?.messages.map((m) => `${m.by} ${m.text}`).join(" ") ?? ""}`.toLowerCase().includes(needle));

  return (
    <Card className={`${frame} !overflow-visible`}>
      <div className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-80 ${asked ? "hidden" : "flex"}`}>
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-xl font-extrabold tracking-tight">Inbox</h1>
            {side === "builder" && <NewMessage />}
          </div>
          <label className="flex items-center gap-2 rounded-xl bg-ink/[0.05] px-3 transition-colors focus-within:bg-ink/[0.08]">
            <Icon name="search" className="h-4 w-4 shrink-0 text-ink-soft" />
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search messages" aria-label="Search messages" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-ink-soft/70" />
          </label>
          <Segmented
            label="Which conversations"
            value={show}
            onChange={setShow}
            options={[
              { value: "all", label: "All" },
              { value: "unread", label: "Unread", count: unreadCount },
            ]}
          />
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
          {listed.map((r) => {
            const m = r.thread?.messages.at(-1);
            const n = unread(r);
            const on = !!open && keyOf(r.target) === keyOf(open.target);
            const group = r.target.kind === "project";
            const preview = m ? `${m.who === viewer ? "You: " : group ? `${m.by.split(/[ ,]/)[0]}: ` : ""}${m.text || "Sent a file"}` : group ? "Message everyone on this project" : "No messages yet";
            return (
              <li key={keyOf(r.target)} className="border-b border-line/60">
                <Link href={`${base}/${keyOf(r.target)}`} aria-current={on ? "page" : undefined} className={`relative flex items-start gap-3 px-4 py-3.5 transition-colors ${on ? "bg-ink/[0.05]" : "hover:bg-ink/[0.03]"}`}>
                  {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" />}
                  <Face name={r.title} project={group} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${n ? "font-extrabold" : "font-semibold"}`}>{r.title}</span>
                      {m && <span className={`shrink-0 text-[11px] tabular-nums ${n ? "font-bold text-ink" : "text-ink-soft"}`}>{m.at.slice(0, 10) === todayISO() ? time(m.at) : fmtDate(m.at.slice(0, 10)).replace(/ \d{4}$/, "")}</span>}
                    </span>
                    <span className="block truncate text-[11px] text-ink-soft">{group ? "Project channel" : r.sub}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className={`min-w-0 flex-1 truncate text-xs ${n ? "font-semibold" : "text-ink-soft"}`}>{preview}</span>
                      {n > 0 && <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">{n}</span>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
          {listed.length === 0 && <li className="px-4 py-10 text-center text-sm text-ink-soft">{find ? "Nothing matches that." : show === "unread" ? "You are up to date." : "No conversations yet."}</li>}
        </ul>
      </div>
      <div className={`min-w-0 flex-1 flex-col md:flex ${asked ? "flex" : "hidden"}`}>
        {open ? <Conversation key={keyOf(open.target)} target={open.target} side={side} title={open.title} sub={open.sub} back={base} /> : <p className="m-auto px-6 text-center text-sm text-ink-soft">No conversations yet.</p>}
      </div>
    </Card>
  );
}
