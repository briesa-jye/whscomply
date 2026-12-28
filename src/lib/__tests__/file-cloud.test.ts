import { describe, expect, it } from "vitest";
import { attachmentIds, cacheKey, cloudFiles, safeToShow, type FileRemote } from "../file-cloud";

function setup() {
  const device = new Map<string, Blob>();
  const sent = new Map<string, Blob>();
  let ids: string[] = [];
  const net = { up: true };
  const remote: FileRemote = {
    async upload(id, file) {
      if (!net.up) throw new Error("offline");
      sent.set(id, file);
    },
    download: async (id) => sent.get(id),
    list: async () => [...sent.keys()],
  };
  const files = cloudFiles({
    org: "o1",
    remote,
    local: { get: async (k) => device.get(k), put: async (k, f) => device.set(k, f), delete: async (k) => device.delete(k) },
    waiting: { read: () => ids, write: (next) => (ids = next) },
  });
  return { files, device, sent, net, waiting: () => ids };
}
const blob = (text: string) => new Blob([text], { type: "text/plain" });

describe("company files", () => {
  it("keeps a new file on the device and sends it", async () => {
    const t = setup();
    await t.files.put("a", blob("one"));
    await t.files.flush();
    expect(t.device.has(cacheKey("o1", "a"))).toBe(true);
    expect(t.sent.has("a")).toBe(true);
    expect(t.waiting()).toEqual([]);
  });

  it("holds a file while offline and sends it later", async () => {
    const t = setup();
    t.net.up = false;
    await t.files.put("a", blob("one"));
    await t.files.flush();
    expect(t.files.state()).toEqual({ waiting: 1, failed: true });
    t.net.up = true;
    await t.files.flush();
    expect(t.sent.has("a")).toBe(true);
    expect(t.files.state()).toEqual({ waiting: 0, failed: false });
  });

  it("fetches another device's file once and keeps it", async () => {
    const t = setup();
    t.sent.set("b", blob("two"));
    expect(await (await t.files.get("b"))?.text()).toBe("two");
    expect(t.device.has(cacheKey("o1", "b"))).toBe(true);
    expect(await t.files.get("missing")).toBeUndefined();
  });

  it("sends files that were added before files were saved", async () => {
    const t = setup();
    t.device.set("old", blob("old"));
    t.sent.set("there", blob("x"));
    await t.files.backfill(["old", "there", "gone"]);
    expect([...t.sent.keys()].sort()).toEqual(["old", "there"]);
    expect(t.waiting()).toEqual([]);
  });

  it("does not send a file that was removed first", async () => {
    const t = setup();
    t.net.up = false;
    await t.files.put("a", blob("one"));
    await t.files.flush();
    await t.files.delete("a");
    expect(t.waiting()).toEqual([]);
    expect(t.device.size).toBe(0);
  });

  it("finds attachments anywhere in the records", () => {
    const a = { id: "f1", name: "a.jpg", mime: "image/jpeg", size: 3 };
    expect(attachmentIds({ defects: [{ id: "d1", name: "Crack", photos: [a] }], plant: [{ photo: a }] })).toEqual(["f1"]);
  });

  it("only shows harmless types in the browser", () => {
    expect(safeToShow("image/png")).toBe(true);
    expect(safeToShow("application/pdf")).toBe(true);
    expect(safeToShow("image/svg+xml")).toBe(false);
    expect(safeToShow("text/html")).toBe(false);
  });
});
