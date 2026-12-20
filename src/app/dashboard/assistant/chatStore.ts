export type ToolStatus =
  | "pending" // waiting for the user to approve
  | "running"
  | "done"
  | "declined"
  | "error"
  | "cancelled";

export type ToolPart = {
  type: "tool";
  id: string;
  name: string;
  input: Record<string, unknown>;
  write: boolean;
  status: ToolStatus;
  /** What the step is, in words: "Looking up properties", "Create task". */
  title: string;
  /** The specifics, shown on approval cards and under finished steps. */
  detail?: string;
  /** Plain outcome shown after it ran. */
  outcome?: string;
  link?: { path: string; label: string };
  /** a real screen shown inside the chat */
  screen?: { path: string; title: string };
  /** questions put to the user, and their answers once given */
  ask?: { questions: { question: string; options?: string[] }[]; answers?: string[] };
};

export type Part = { type: "text"; text: string } | ToolPart;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: Part[];
};

export type Conversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
};

export type ChatState = { activeId: string | null; conversations: Conversation[] };

export const NEW_TITLE = "New chat";
const MAX_MESSAGES = 60;
const MAX_CONVERSATIONS = 40;

const KEY = "whscomply-assistant-v3";
const OLD_KEY = "whscomply-assistant-v2";
const listeners = new Set<() => void>();
const EMPTY_MESSAGES: ChatMessage[] = [];
const EMPTY_STATE: ChatState = { activeId: null, conversations: [] };

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

/** A short title from the first thing the person asked. */
export function titleFrom(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) return NEW_TITLE;
  return t.length > 48 ? `${t.slice(0, 47).trimEnd()}…` : t;
}

const firstUserText = (messages: ChatMessage[]) => {
  const m = messages.find((x) => x.role === "user");
  const p = m?.parts[0];
  return p && p.type === "text" ? p.text : "";
};

/* ---------- reading, with a cache so the same state is the same object until it changes ---------- */

let cacheKey: string | undefined;
let cacheVal: ChatState = EMPTY_STATE;

function parse(raw: string | null): ChatState | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as ChatState;
    if (!p || !Array.isArray(p.conversations)) return null;
    return { activeId: typeof p.activeId === "string" ? p.activeId : null, conversations: p.conversations };
  } catch {
    return null;
  }
}

/** The single conversation older versions kept becomes the first saved chat. */
function migrate(oldRaw: string | null): ChatState | null {
  if (!oldRaw) return null;
  try {
    const msgs = JSON.parse(oldRaw) as ChatMessage[];
    if (!Array.isArray(msgs) || !msgs.length) return null;
    const now = Date.now();
    const id = uid();
    return {
      activeId: id,
      conversations: [{ id, title: titleFrom(firstUserText(msgs)), createdAt: now, updatedAt: now, messages: msgs }],
    };
  } catch {
    return null;
  }
}

export function readState(): ChatState {
  let raw: string | null = null;
  let old: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
    old = raw ? null : localStorage.getItem(OLD_KEY);
  } catch {
    return cacheVal;
  }
  const key = `${raw ?? ""}|${old ?? ""}`;
  if (key === cacheKey) return cacheVal;
  cacheKey = key;
  cacheVal = parse(raw) ?? migrate(old) ?? EMPTY_STATE;
  return cacheVal;
}

function commit(next: ChatState) {
  // keep the newest chats, and never drop the one that is open
  let list = next.conversations;
  if (list.length > MAX_CONVERSATIONS) {
    const keep = [...list].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS);
    const ids = new Set(keep.map((c) => c.id));
    if (next.activeId && !ids.has(next.activeId)) {
      const open = list.find((c) => c.id === next.activeId);
      if (open) keep[keep.length - 1] = open;
    }
    list = list.filter((c) => keep.some((k) => k.id === c.id));
  }
  const state: ChatState = { activeId: next.activeId, conversations: list };
  cacheVal = state;
  try {
    const raw = JSON.stringify(state);
    localStorage.setItem(KEY, raw);
    // the older single-chat copy is no longer needed once the new one is saved
    localStorage.removeItem(OLD_KEY);
    cacheKey = `${raw}|`;
  } catch {
    cacheKey = undefined;
  }
  listeners.forEach((l) => l());
}

export function subscribeChat(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export const serverState = () => EMPTY_STATE;
export const serverChat = () => EMPTY_MESSAGES;

/* ---------- the open conversation, in the shape the chat screen already used ---------- */

/** The messages of a chat. With no id, the one that is open. */
export function readChat(id?: string): ChatMessage[] {
  const st = readState();
  const want = id ?? st.activeId;
  return st.conversations.find((c) => c.id === want)?.messages ?? EMPTY_MESSAGES;
}

/** Saves the messages of a chat (the open one when no id is given), starting a chat if there is none yet. */
export function writeChat(next: ChatMessage[], id?: string) {
  const st = readState();
  const target = id ?? st.activeId;
  const capped = next.slice(-MAX_MESSAGES);
  const now = Date.now();
  if (!target || !st.conversations.some((c) => c.id === target)) {
    if (!capped.length) return;
    const nid = target ?? uid();
    commit({
      activeId: id ? st.activeId : nid,
      conversations: [{ id: nid, title: titleFrom(firstUserText(capped)), createdAt: now, updatedAt: now, messages: capped }, ...st.conversations],
    });
    return;
  }
  commit({
    ...st,
    conversations: st.conversations.map((c) =>
      c.id !== target
        ? c
        : {
            ...c,
            messages: capped,
            updatedAt: capped.length > c.messages.length || capped.some((m, i) => m !== c.messages[i]) ? now : c.updatedAt,
            title: c.title === NEW_TITLE ? titleFrom(firstUserText(capped)) : c.title,
          },
    ),
  });
}

/** Makes sure a chat is open to write into, and returns its id. */
export function ensureChat(): string {
  const st = readState();
  if (st.activeId && st.conversations.some((c) => c.id === st.activeId)) return st.activeId;
  return newChat();
}

/** Opens a fresh chat. An empty one that is already open is reused, so New chat never piles up blanks. */
export function newChat(): string {
  const st = readState();
  const open = st.conversations.find((c) => c.id === st.activeId);
  if (open && open.messages.length === 0) return open.id;
  const empty = st.conversations.find((c) => c.messages.length === 0);
  if (empty) {
    commit({ ...st, activeId: empty.id });
    return empty.id;
  }
  const now = Date.now();
  const id = uid();
  commit({ activeId: id, conversations: [{ id, title: NEW_TITLE, createdAt: now, updatedAt: now, messages: [] }, ...st.conversations] });
  return id;
}

export function selectChat(id: string) {
  const st = readState();
  if (st.activeId === id || !st.conversations.some((c) => c.id === id)) return;
  commit({ ...st, activeId: id });
}

export function renameChat(id: string, title: string) {
  const t = title.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!t) return;
  const st = readState();
  commit({ ...st, conversations: st.conversations.map((c) => (c.id === id ? { ...c, title: t } : c)) });
}

export function deleteChat(id: string) {
  const st = readState();
  const rest = st.conversations.filter((c) => c.id !== id);
  const activeId = st.activeId === id ? ([...rest].sort((a, b) => b.updatedAt - a.updatedAt)[0]?.id ?? null) : st.activeId;
  commit({ activeId, conversations: rest });
}

/** Updates one step of a reply wherever it is, because an approval can arrive after the person has moved to another chat. */
export function patchToolPart(partId: string, patch: Partial<ToolPart>) {
  const st = readState();
  let hit = false;
  const conversations = st.conversations.map((c) => {
    if (!c.messages.some((m) => m.parts.some((p) => p.type === "tool" && p.id === partId))) return c;
    hit = true;
    return {
      ...c,
      messages: c.messages.map((m) => ({
        ...m,
        parts: m.parts.map((p) => (p.type === "tool" && p.id === partId ? { ...p, ...patch } : p)),
      })),
    };
  });
  if (hit) commit({ ...st, conversations });
}

/** Marks steps still waiting or running as cancelled, in every chat. For when nothing is actually running, so they were cut off. */
export function cancelStaleSteps() {
  const st = readState();
  let hit = false;
  const stale = (p: Part) => p.type === "tool" && (p.status === "pending" || p.status === "running");
  const conversations = st.conversations.map((c) => {
    if (!c.messages.some((m) => m.parts.some(stale))) return c;
    hit = true;
    return {
      ...c,
      messages: c.messages.map((m) => ({
        ...m,
        parts: m.parts.map((p) => (stale(p) ? { ...(p as ToolPart), status: "cancelled" as const } : p)),
      })),
    };
  });
  if (hit) commit({ ...st, conversations });
}

/* ---------- how the assistant works ---------- */

/**
 * "auto": the assistant carries out changes straight away and every one is recorded in the audit log.
 * "ask": each change waits for the person to approve it. Autonomous unless the person chooses otherwise.
 */
export type Mode = "auto" | "ask";
const MODE_KEY = "whscomply-assistant-mode";

export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === "ask" ? "ask" : "auto";
  } catch {
    return "auto";
  }
}
export function writeMode(m: Mode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // fine: it just will not be remembered
  }
  listeners.forEach((l) => l());
}
/** Kept under the old names the chat screen uses. */
export const readAskFirst = () => readMode() === "ask";
export const writeAskFirst = (on: boolean) => writeMode(on ? "ask" : "auto");
export const serverAsk = () => false;

/** The controller of the run in progress, so Stop works from any page instance. */
let ctrl: AbortController | null = null;
export const setCtrl = (c: AbortController | null) => {
  ctrl = c;
};
export const abortRun = () => ctrl?.abort();

/** Whether an agent run is in progress, and in which chat. Kept outside the page so it survives moving around the dashboard. */
let running = false;
let runningIn: string | null = null;
export const isRunning = () => running;
export const runningChat = () => (running ? runningIn : null);
export const serverRunning = () => false;
export const serverRunningChat = () => null;
export function setRunning(on: boolean, chatId?: string) {
  running = on;
  runningIn = on ? (chatId ?? null) : null;
  listeners.forEach((l) => l());
}

/** questions the assistant has put to the person, waiting for their answers */
export const answerWaits = new Map<string, (answers: string[] | null) => void>();

/** Called by the question card when the person answers. */
export function answerQuestions(id: string, answers: string[]) {
  const fn = answerWaits.get(id);
  if (!fn) return;
  answerWaits.delete(id);
  patchToolPart(id, { status: "done", outcome: "Answered", ask: undefined });
  fn(answers);
}

/** screens opened in this visit stay live; ones from an earlier visit start folded away */
const fresh = new Set<string>();
export const markFresh = (id: string) => void fresh.add(id);
export const isFresh = (id: string) => fresh.has(id);
