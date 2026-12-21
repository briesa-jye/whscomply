"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachmentStrip } from "@/components/app/Attachments";
import { Select } from "@/components/app/Select";
import { useStore } from "@/components/app/DemoStore";
import { Card, Segmented } from "@/components/app/ui";
import { initialsOf, me } from "@/lib/data";
import { prepareImage, saveAttachment, type Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { money } from "@/lib/quotes";
import { tenderState } from "@/lib/tenders";
import { append, markRead, newestFirst, sendable, threadFor, unreadIn, unreadTotal, type Message, type Side } from "@/lib/messages";

const stamp = () => {
  const d = new Date();
  return `${todayISO()}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const day = (at: string) => (at.slice(0, 10) === todayISO() ? "Today" : fmtDate(at.slice(0, 10)));
const time = (at: string) => at.slice(11, 16);
const newId = () => `m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Sends a message into a business's conversation, starting one if there is none. */
export function useSendMessage() {
  const s = useStore();
  return useCallback(
    (subId: string, from: Side, text: string, extra?: { files?: Attachment[]; tenderId?: string }) => {
      if (!sendable(text, extra?.files)) return;
      const sub = s.subs.find((x) => x.id === subId);
      const m: Message = { id: newId(), from, by: from === "builder" ? me.name : sub?.contact || sub?.name || "Subcontractor", text: text.trim(), at: stamp(), ...(extra?.files?.length ? { files: extra.files } : {}), ...(extra?.tenderId ? { tenderId: extra.tenderId } : {}) };
      const t = threadFor(s.threads, subId);
      if (t) s.patch("threads", t.id, append(t, m));
      else s.add("threads", { subId, ...append({ id: "", subId, messages: [], seenByBuilder: 0, seenBySub: 0 }, m) }, { area: "Quotes", projectId: "", act: `started a conversation with ${sub?.name ?? "a subcontractor"}`, to: "Sent" });
    },
    [s],
  );
}

/** The inbox button beside the bell, with how many messages are waiting. */
export function InboxButton({ side, subId }: { side: Side; subId?: string }) {
  const s = useStore();
  const n = s.ready ? unreadTotal(side === "builder" ? s.threads : s.threads.filter((t) => t.subId === subId), side) : 0;
  return (
    <Link href={side === "builder" ? "/dashboard/inbox" : "/portal/inbox"} aria-label={`Inbox${n ? `, ${n} unread` : ""}`} title="Inbox" className="relative flex h-10 w-9 shrink-0 items-center justify-center rounded-full hover:bg-tint sm:w-10">
      <Icon name="chat" className="h-5 w-5" />
      {n > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">{n}</span>}
    </Link>
  );
}

function Face({ name, className = "h-10 w-10 text-xs" }: { name: string; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-ink/[0.12] to-ink/[0.06] font-bold tracking-wide ${className}`}>{initialsOf(name)}</span>;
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
          <span className="ml-auto text-[11px] text-ink-soft/80 max-sm:hidden">Enter to send</span>
          <button type="submit" disabled={!ready} className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-ink transition-[background-color,opacity] hover:bg-accent/85 disabled:bg-ink/[0.08] disabled:text-ink-soft max-sm:ml-auto">
            Send
          </button>
        </div>
      </div>
    </form>
  );
}

const headLink = "rounded-lg border border-line px-3 py-1.5 text-xs font-semibold transition-colors hover:border-ink/40";

function Conversation({ subId, side, title, sub, back, phone, email }: { subId: string; side: Side; title: string; sub: string; back?: string; phone?: string; email?: string }) {
  const s = useStore();
  const send = useSendMessage();
  const thread = threadFor(s.threads, subId);
  const end = useRef<HTMLDivElement>(null);
  const count = thread?.messages.length ?? 0;
  const unread = thread ? unreadIn(thread, side) : 0;

  const { patch } = s;
  useEffect(() => {
    if (thread && unread > 0) patch("threads", thread.id, markRead(thread, side));
  }, [thread, unread, patch, side]);
  useEffect(() => {
    const box = end.current?.parentElement?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count, subId]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex h-[4.5rem] shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6">
        {back && (
          <Link href={back} aria-label="All conversations" className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint md:hidden">
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
          </Link>
        )}
        <Face name={title} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-base font-extrabold tracking-tight">{title}</h2>
          <p className="truncate text-xs text-ink-soft">{sub}</p>
        </div>
        {phone && (
          <a href={`tel:${phone.replace(/\s/g, "")}`} className={`${headLink} max-sm:hidden`}>
            Call
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} className={`${headLink} max-sm:hidden`}>
            Email
          </a>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
        {/* short conversations sit just above the message box, as in any chat */}
        <div className="flex min-h-full flex-col justify-end px-4 py-5 sm:px-6">
          {count === 0 && (
            <div className="m-auto text-center">
              <Face name={title} className="mx-auto h-14 w-14 text-base" />
              <p className="mt-3 text-sm font-semibold">{title}</p>
              <p className="mt-1 text-sm text-ink-soft">No messages yet. Write the first one below.</p>
            </div>
          )}
          {thread?.messages.map((m, i) => {
            const mine = m.from === side;
            const prev = thread.messages[i - 1];
            const next = thread.messages[i + 1];
            const newDay = !prev || prev.at.slice(0, 10) !== m.at.slice(0, 10);
            // messages from one person on one day read as one group
            const first = newDay || prev.from !== m.from;
            const last = !next || next.from !== m.from || next.at.slice(0, 10) !== m.at.slice(0, 10);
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
                    {m.tenderId && <RequestCard id={m.tenderId} subId={subId} side={side} />}
                    {last && <p className="mt-1 px-1 text-[11px] tabular-nums text-ink-soft/80">{time(m.at)}</p>}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={end} />
        </div>
      </div>

      <Composer key={subId} to={title} onSend={(text, files) => send(subId, side, text, { files })} />
    </div>
  );
}

const frame = "flex h-[calc(100dvh-10rem)] min-h-[30rem] overflow-hidden lg:h-[calc(100dvh-9rem)]";

/** The builder's inbox: conversations on the left, the open one on the right. */
export function BuilderInbox({ subId }: { subId?: string }) {
  const s = useStore();
  const router = useRouter();
  const [find, setFind] = useState("");
  const [show, setShow] = useState<"all" | "unread">("all");
  if (!s.ready) return null;

  const talking = newestFirst(s.threads).flatMap((t) => {
    const sub = s.subs.find((x) => x.id === t.subId);
    return sub ? [{ sub, thread: t }] : [];
  });
  const quiet = s.subs.filter((x) => !threadFor(s.threads, x.id)).sort((a, b) => a.name.localeCompare(b.name));
  const open = s.subs.find((x) => x.id === subId) ?? talking[0]?.sub;
  const unreadCount = talking.filter((x) => unreadIn(x.thread, "builder") > 0).length;
  const needle = find.toLowerCase();
  const listed = talking.filter(
    ({ sub, thread }) =>
      (show === "all" || unreadIn(thread, "builder") > 0 || sub.id === subId) && `${sub.name} ${sub.contact} ${sub.trade} ${thread.messages.map((m) => m.text).join(" ")}`.toLowerCase().includes(needle),
  );

  return (
    <Card className={frame}>
      <div className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-80 ${subId ? "hidden" : "flex"}`}>
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-xl font-extrabold tracking-tight">Inbox</h1>
            {quiet.length > 0 && (
              <Select aria-label="New message" value="" onChange={(e) => e.target.value && router.push(`/dashboard/inbox/${e.target.value}`)} className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-ink/40">
                <option value="">New message</option>
                {quiet.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.trade}
                  </option>
                ))}
              </Select>
            )}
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
          {listed.map(({ sub, thread }) => {
            const m = thread.messages.at(-1);
            const n = unreadIn(thread, "builder");
            const on = sub.id === open?.id;
            return (
              <li key={sub.id} className="border-b border-line/60">
                <Link href={`/dashboard/inbox/${sub.id}`} aria-current={on ? "page" : undefined} className={`relative flex items-start gap-3 px-4 py-3.5 transition-colors ${on ? "bg-ink/[0.05]" : "hover:bg-ink/[0.03]"}`}>
                  {on && <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" />}
                  <Face name={sub.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={`truncate text-sm ${n ? "font-extrabold" : "font-semibold"}`}>{sub.name}</span>
                      {m && <span className={`shrink-0 text-[11px] tabular-nums ${n ? "font-bold text-ink" : "text-ink-soft"}`}>{m.at.slice(0, 10) === todayISO() ? time(m.at) : fmtDate(m.at.slice(0, 10)).replace(/ \d{4}$/, "")}</span>}
                    </span>
                    <span className="block truncate text-[11px] text-ink-soft">{sub.trade}</span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className={`min-w-0 flex-1 truncate text-xs ${n ? "font-semibold" : "text-ink-soft"}`}>{m ? `${m.from === "builder" ? "You: " : ""}${m.text || "Sent a file"}` : ""}</span>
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
      <div className={`min-w-0 flex-1 flex-col md:flex ${subId ? "flex" : "hidden"}`}>
        {open ? (
          <Conversation key={open.id} subId={open.id} side="builder" title={open.name} sub={[open.trade, open.contact, open.phone].filter(Boolean).join(" · ")} back="/dashboard/inbox" phone={open.phone} email={open.email} />
        ) : (
          <p className="m-auto px-6 text-center text-sm text-ink-soft">Choose New message to write to one of your subcontractors.</p>
        )}
      </div>
    </Card>
  );
}

/** A subcontractor's inbox: their conversation with the builder who added them. */
export function SubInbox({ subId }: { subId: string }) {
  const s = useStore();
  if (!s.ready) return null;
  const c = s.settings.company;
  return (
    <Card className={frame}>
      <Conversation subId={subId} side="sub" title={c.name} sub="Your builder" phone={c.phone} email={c.email} />
    </Card>
  );
}
