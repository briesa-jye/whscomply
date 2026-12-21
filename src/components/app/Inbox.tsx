"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField, AttachmentStrip } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, Card, EmptyState, field } from "@/components/app/ui";
import { initialsOf, me } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { append, markRead, newestFirst, sendable, threadFor, unreadIn, unreadTotal, type Message, type Side, type Thread } from "@/lib/messages";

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
    <Link href={side === "builder" ? "/dashboard/inbox" : "/portal/inbox"} aria-label={`Inbox${n ? `, ${n} unread` : ""}`} title="Inbox" className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-tint">
      <Icon name="chat" className="h-5 w-5" />
      {n > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-ink">{n}</span>}
    </Link>
  );
}

function Face({ name, className = "h-10 w-10" }: { name: string; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-ink/10 text-xs font-bold ${className}`}>{initialsOf(name)}</span>;
}

/** A price request attached to a message. */
function RequestCard({ id, side }: { id: string; side: Side }) {
  const s = useStore();
  const t = s.tenders.find((x) => x.id === id);
  if (!t) return null;
  return (
    <Link href={side === "builder" ? `/dashboard/quotes/tenders/${t.id}` : "/portal/pricing"} className="mt-2 flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-ink transition-colors hover:border-ink/30">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/20">
        <Icon name="clipboard" className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-semibold">{t.trade} price request</span>
        <span className="block truncate text-[11px] text-ink-soft">
          {t.title} · due {fmtDate(t.due)}
        </span>
      </span>
      <Icon name="arrow" className="h-4 w-4 shrink-0 text-ink-soft" />
    </Link>
  );
}

function Conversation({ subId, side, title, sub, back }: { subId: string; side: Side; title: string; sub: string; back?: string }) {
  const s = useStore();
  const send = useSendMessage();
  const thread = threadFor(s.threads, subId);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const count = thread?.messages.length ?? 0;
  const unread = thread ? unreadIn(thread, side) : 0;

  const { patch } = s;
  useEffect(() => {
    if (thread && unread > 0) patch("threads", thread.id, markRead(thread, side));
  }, [thread, unread, patch, side]);
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [count, subId]);

  const submit = () => {
    if (!sendable(text, files)) return;
    send(subId, side, text, { files });
    setText("");
    setFiles([]);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        {back && (
          <Link href={back} aria-label="All conversations" className="-ml-1 flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint md:hidden">
            <Icon name="arrow" className="h-4 w-4 rotate-180" />
          </Link>
        )}
        <Face name={title} />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          <p className="truncate text-xs text-ink-soft">{sub}</p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5" data-lenis-prevent>
        {count === 0 && <p className="py-12 text-center text-sm text-ink-soft">No messages yet. Say hello.</p>}
        {thread?.messages.map((m, i) => {
          const mine = m.from === side;
          const newDay = i === 0 || thread.messages[i - 1].at.slice(0, 10) !== m.at.slice(0, 10);
          return (
            <div key={m.id}>
              {newDay && <p className="my-4 text-center text-[11px] font-medium text-ink-soft first:mt-0">{day(m.at)}</p>}
              <div className={`mb-2 flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[min(30rem,85%)]">
                  <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${mine ? "rounded-br-md bg-ink text-bg" : "rounded-bl-md bg-ink/[0.06]"}`}>
                    {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                    {m.files && (
                      <div className="mt-2">
                        <AttachmentStrip files={m.files} />
                      </div>
                    )}
                    {m.tenderId && <RequestCard id={m.tenderId} side={side} />}
                  </div>
                  <p className={`mt-1 px-1 text-[11px] text-ink-soft ${mine ? "text-right" : ""}`}>
                    {mine ? "" : `${m.by} · `}
                    {time(m.at)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="space-y-2 border-t border-line p-3"
      >
        <div className="flex items-end gap-2">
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
            placeholder={`Message ${title}`}
            aria-label={`Message ${title}`}
            className={`${field} max-h-32 min-h-11 flex-1 resize-none [field-sizing:content]`}
          />
          <button type="submit" disabled={!sendable(text, files)} className={`${btnDark} h-11 disabled:opacity-40`}>
            Send
          </button>
        </div>
        <AttachField files={files} onChange={setFiles} label="Attach" compact />
      </form>
    </div>
  );
}

const frame = "flex h-[calc(100dvh-13rem)] min-h-[28rem] overflow-hidden lg:h-[calc(100dvh-11rem)]";

/** The builder's inbox: every business on the left, the open conversation on the right. */
export function BuilderInbox({ subId }: { subId?: string }) {
  const s = useStore();
  const [find, setFind] = useState("");
  if (!s.ready) return null;
  const match = (name: string) => name.toLowerCase().includes(find.toLowerCase());
  const talking = newestFirst(s.threads).flatMap((t) => {
    const sub = s.subs.find((x) => x.id === t.subId);
    return sub && match(sub.name) ? [{ sub, thread: t as Thread | undefined }] : [];
  });
  const quiet = s.subs.filter((x) => !threadFor(s.threads, x.id) && match(x.name)).map((sub) => ({ sub, thread: undefined as Thread | undefined }));
  const open = s.subs.find((x) => x.id === subId) ?? talking[0]?.sub;

  const row = ({ sub, thread }: { sub: (typeof s.subs)[number]; thread?: Thread }) => {
    const last = thread?.messages.at(-1);
    const n = thread ? unreadIn(thread, "builder") : 0;
    return (
      <li key={sub.id}>
        <Link href={`/dashboard/inbox/${sub.id}`} aria-current={sub.id === open?.id ? "page" : undefined} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${sub.id === open?.id ? "bg-ink/[0.07]" : "hover:bg-ink/[0.04]"}`}>
          <Face name={sub.name} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className={`truncate text-sm ${n ? "font-bold" : "font-semibold"}`}>{sub.name}</span>
              {last && <span className="shrink-0 text-[11px] text-ink-soft">{last.at.slice(0, 10) === todayISO() ? time(last.at) : fmtDate(last.at.slice(0, 10)).replace(/ \d{4}$/, "")}</span>}
            </span>
            <span className={`block truncate text-xs ${n ? "font-semibold" : "text-ink-soft"}`}>{last ? `${last.from === "builder" ? "You: " : ""}${last.text || "Sent a file"}` : sub.trade}</span>
          </span>
          {n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-ink">{n}</span>}
        </Link>
      </li>
    );
  };

  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-extrabold tracking-tight">Inbox</h1>
      <Card className={frame}>
        <div className={`w-full shrink-0 flex-col border-r border-line md:flex md:w-72 lg:w-80 ${subId ? "hidden" : "flex"}`}>
          <div className="border-b border-line p-3">
            <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search businesses" aria-label="Search businesses" className={field} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2" data-lenis-prevent>
            <ul className="space-y-0.5">{talking.map(row)}</ul>
            {quiet.length > 0 && (
              <>
                <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-ink-soft">Start a conversation</p>
                <ul className="space-y-0.5">{quiet.map(row)}</ul>
              </>
            )}
            {talking.length + quiet.length === 0 && <p className="px-3 py-6 text-center text-sm text-ink-soft">No business by that name.</p>}
          </div>
        </div>
        <div className={`min-w-0 flex-1 flex-col md:flex ${subId ? "flex" : "hidden"}`}>
          {open ? (
            <Conversation key={open.id} subId={open.id} side="builder" title={open.name} sub={[open.trade, open.contact, open.phone].filter(Boolean).join(" · ")} back="/dashboard/inbox" />
          ) : (
            <EmptyState title="No conversations yet." body="Pick a business on the left to write to them." />
          )}
        </div>
      </Card>
    </>
  );
}

/** A subcontractor's inbox: their conversation with the builder who added them. */
export function SubInbox({ subId }: { subId: string }) {
  const s = useStore();
  if (!s.ready) return null;
  const builder = s.settings.company.name;
  return (
    <>
      <h1 className="mb-4 font-display text-2xl font-extrabold tracking-tight">Inbox</h1>
      <Card className={frame}>
        <Conversation subId={subId} side="sub" title={builder} sub="Your builder" />
      </Card>
    </>
  );
}
