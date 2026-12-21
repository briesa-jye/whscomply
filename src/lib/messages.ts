import type { Attachment } from "@/lib/files";

/**
 * Messages between a builder and the businesses in their subcontractor book: one conversation per business.
 * A message can carry a price request or a price, which then shows as a card that opens it.
 */
export type Side = "builder" | "sub";

export type Message = {
  id: string;
  from: Side;
  /** the person or business who wrote it */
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
  subId: string;
  messages: Message[];
  /** how many messages each side has read */
  seenByBuilder: number;
  seenBySub: number;
};

export const threadFor = (threads: Thread[], subId: string) => threads.find((t) => t.subId === subId);

const seenKey = (side: Side) => (side === "builder" ? "seenByBuilder" : "seenBySub");

/** Messages from the other side that this side has not read. */
export const unreadIn = (t: Thread, side: Side) => t.messages.slice(t[seenKey(side)]).filter((m) => m.from !== side).length;

export const unreadTotal = (threads: Thread[], side: Side) => threads.reduce((n, t) => n + unreadIn(t, side), 0);

/** Adds a message. Writing counts as having read what came before. */
export function append(t: Thread, m: Message): Pick<Thread, "messages" | "seenByBuilder" | "seenBySub"> {
  const messages = [...t.messages, m];
  return { messages, seenByBuilder: t.seenByBuilder, seenBySub: t.seenBySub, [seenKey(m.from)]: messages.length };
}

export const markRead = (t: Thread, side: Side) => ({ [seenKey(side)]: t.messages.length }) as Partial<Thread>;

/** The conversations, the one written in most recently first. */
export const newestFirst = (threads: Thread[]) => [...threads].sort((a, b) => (b.messages.at(-1)?.at ?? "").localeCompare(a.messages.at(-1)?.at ?? ""));

export const sendable = (text: string, files: Attachment[] = []) => !!text.trim() || files.length > 0;
