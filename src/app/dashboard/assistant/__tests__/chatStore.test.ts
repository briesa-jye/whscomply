import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
});

import {
  deleteChat,
  ensureChat,
  newChat,
  NEW_TITLE,
  patchToolPart,
  readChat,
  readMode,
  readState,
  renameChat,
  selectChat,
  titleFrom,
  writeChat,
  writeMode,
  type ChatMessage,
} from "../chatStore";

const user = (text: string): ChatMessage => ({ id: `u-${text}`, role: "user", parts: [{ type: "text", text }] });
const bot = (text: string): ChatMessage => ({ id: `b-${text}`, role: "assistant", parts: [{ type: "text", text }] });

beforeEach(() => mem.clear());

describe("conversations", () => {
  it("starts with nothing saved", () => {
    expect(readState().conversations).toEqual([]);
    expect(readChat()).toEqual([]);
  });

  it("saves a chat on the first message and titles it from what was asked", () => {
    const id = ensureChat();
    writeChat([user("Raise an action for Ryan about the Level 3 edge protection"), bot("Done")], id);
    const st = readState();
    expect(st.conversations).toHaveLength(1);
    expect(st.activeId).toBe(id);
    expect(st.conversations[0].title).toBe("Raise an action for Ryan about the Level 3 edge…");
    expect(readChat()).toHaveLength(2);
  });

  it("keeps chats apart, and writing to one does not change which is open", () => {
    const a = ensureChat();
    writeChat([user("first chat")], a);
    const b = newChat();
    expect(b).not.toBe(a);
    writeChat([user("second chat")], b);
    writeChat([user("first chat"), bot("reply")], a); // a run finishing in the background
    expect(readState().activeId).toBe(b);
    expect(readChat(a)).toHaveLength(2);
    expect(readChat(b)).toHaveLength(1);
  });

  it("reuses an empty chat instead of piling up blanks", () => {
    const a = newChat();
    expect(newChat()).toBe(a);
    expect(readState().conversations).toHaveLength(1);
  });

  it("switches, renames and deletes, moving to the most recent chat when the open one goes", () => {
    const a = ensureChat();
    writeChat([user("alpha")], a);
    const b = newChat();
    writeChat([user("beta")], b);
    selectChat(a);
    expect(readState().activeId).toBe(a);
    renameChat(a, "  Site safety review  ");
    expect(readState().conversations.find((c) => c.id === a)?.title).toBe("Site safety review");
    renameChat(a, "   "); // blank is ignored
    expect(readState().conversations.find((c) => c.id === a)?.title).toBe("Site safety review");
    deleteChat(a);
    expect(readState().conversations.map((c) => c.id)).toEqual([b]);
    expect(readState().activeId).toBe(b);
    deleteChat(b);
    expect(readState().activeId).toBeNull();
  });

  it("never lets a rename or later messages overwrite a title the person chose", () => {
    const a = ensureChat();
    writeChat([user("first words")], a);
    renameChat(a, "My title");
    writeChat([user("first words"), bot("ok"), user("more")], a);
    expect(readState().conversations[0].title).toBe("My title");
  });

  it("updates a step in a reply even after the person has moved to another chat", () => {
    const a = ensureChat();
    const step: ChatMessage = { id: "m1", role: "assistant", parts: [{ type: "tool", id: "t1", name: "create_action", input: {}, write: true, status: "pending", title: "Raise an action" }] };
    writeChat([user("do it"), step], a);
    newChat();
    patchToolPart("t1", { status: "done", outcome: "Action raised" });
    const part = readChat(a)[1].parts[0];
    expect(part.type === "tool" && part.status).toBe("done");
  });

  it("keeps at most 40 chats and never drops the open one", () => {
    for (let i = 0; i < 45; i++) {
      const id = newChat();
      writeChat([user(`chat ${i}`)], id);
    }
    const st = readState();
    expect(st.conversations.length).toBeLessThanOrEqual(40);
    expect(st.conversations.some((c) => c.id === st.activeId)).toBe(true);
  });

  it("caps a chat at 60 messages", () => {
    const id = ensureChat();
    writeChat(Array.from({ length: 80 }, (_, i) => user(`m${i}`)), id);
    expect(readChat(id)).toHaveLength(60);
  });
});

describe("older single chat", () => {
  it("becomes the first saved chat without losing anything", () => {
    mem.set("whscomply-assistant-v2", JSON.stringify([user("Who is on site today?"), bot("Five people.")]));
    const st = readState();
    expect(st.conversations).toHaveLength(1);
    expect(st.conversations[0].title).toBe("Who is on site today?");
    expect(readChat()).toHaveLength(2);
    // saving writes the new copy and drops the old one
    writeChat([...readChat(), user("And on Quarry Rd?")]);
    expect(mem.has("whscomply-assistant-v2")).toBe(false);
    expect(readChat()).toHaveLength(3);
  });
});

describe("titles and mode", () => {
  it("titles short, long and empty messages", () => {
    expect(titleFrom("  hello   there ")).toBe("hello there");
    expect(titleFrom("x".repeat(80))).toHaveLength(48);
    expect(titleFrom("")).toBe(NEW_TITLE);
  });

  it("is autonomous unless the person chose to approve each change", () => {
    expect(readMode()).toBe("auto");
    writeMode("ask");
    expect(readMode()).toBe("ask");
    writeMode("auto");
    expect(readMode()).toBe("auto");
  });
});
