import type { Attachment } from "@/lib/files";

/**
 * Messaging inside WHSCOMPLY. A conversation is either direct (the builder and one subcontractor, team member or
 * worker) or a project's channel, which everyone on that project reads and writes in.
 */
export type ThreadKind = "sub" | "member" | "worker" | "project";

/** Who is reading or writing: the builder's office, a subcontractor or a worker. */
export type Viewer = "builder" | `sub:${string}` | `worker:${string}`;

export type Message = {
  id: string;
  who: Viewer;
  /** the name shown beside it */
  by: string;
  text: string;
  /** yyyy-mm-ddThh:mm */
  at: string;
  files?: Attachment[];
  /** the price request this message is about */
  tenderId?: string;
};

export type Thread = {
  id: string;
  kind: ThreadKind;
  /** the subcontractor, member, worker or project it belongs to */
  ref: string;
  messages: Message[];
  /** how many messages each reader has read */
  seen: Record<string, number>;
};

export type Target = { kind: ThreadKind; ref: string };

/** A conversation's address in a link. */
export const keyOf = (t: Target) => `${t.kind}_${t.ref}`;
export function targetOf(key: string): Target | null {
  const at = key.indexOf("_");
  const kind = key.slice(0, at);
  const ref = key.slice(at + 1);
  return at > 0 && ref && (kind === "sub" || kind === "member" || kind === "worker" || kind === "project") ? { kind, ref } : null;
}

export const threadFor = (threads: Thread[], t: Target) => threads.find((x) => x.kind === t.kind && x.ref === t.ref);

/**
 * Whether this reader may see a conversation. The builder's office sees all of them. Anyone else sees their own direct
 * conversation and the channels of the projects they are on, and nothing more.
 */
export function canSee(t: Target, viewer: Viewer, projects: string[]) {
  if (viewer === "builder") return true;
  return t.kind === "project" ? projects.includes(t.ref) : `${t.kind}:${t.ref}` === viewer;
}

/** Messages from others that this reader has not read. */
export const unreadIn = (t: Thread, viewer: Viewer) => t.messages.slice(t.seen[viewer] ?? 0).filter((m) => m.who !== viewer).length;

export const unreadTotal = (threads: Thread[], viewer: Viewer, projects: string[]) => threads.filter((t) => canSee(t, viewer, projects)).reduce((n, t) => n + unreadIn(t, viewer), 0);

/** Adds a message. Writing counts as having read what came before. */
export function append(t: Pick<Thread, "messages" | "seen">, m: Message): Pick<Thread, "messages" | "seen"> {
  const messages = [...t.messages, m];
  return { messages, seen: { ...t.seen, [m.who]: messages.length } };
}

export const markRead = (t: Thread, viewer: Viewer): Pick<Thread, "seen"> => ({ seen: { ...t.seen, [viewer]: t.messages.length } });

/** The conversations, the one written in most recently first. */
export const newestFirst = (threads: Thread[]) => [...threads].sort((a, b) => (b.messages.at(-1)?.at ?? "").localeCompare(a.messages.at(-1)?.at ?? ""));

export const sendable = (text: string, files: Attachment[] = []) => !!text.trim() || files.length > 0;

type OldMessage = Omit<Message, "who"> & { from: "builder" | "sub" };
type OldThread = { id: string; subId: string; messages: OldMessage[]; seenByBuilder: number; seenBySub: number };

/** A conversation saved before there were team, worker and project conversations. */
export function upgradeThread(t: Thread | OldThread): Thread {
  if ("kind" in t) return t;
  const sub: Viewer = `sub:${t.subId}`;
  return {
    id: t.id,
    kind: "sub",
    ref: t.subId,
    messages: t.messages.map(({ from, ...m }) => ({ ...m, who: from === "builder" ? "builder" : sub })),
    seen: { builder: t.seenByBuilder, [sub]: t.seenBySub },
  };
}
