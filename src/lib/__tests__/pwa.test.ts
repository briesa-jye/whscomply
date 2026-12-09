import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import manifest from "../../app/manifest";

const root = new URL("../../../", import.meta.url);
const publicFile = (p: string) => new URL(`public${p}`, root);

/** Width and height from a PNG's header. */
function pngSize(path: URL) {
  const b = readFileSync(path);
  return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
}

describe("manifest", () => {
  const m = manifest();

  it("has what a phone needs to install it as an app", () => {
    expect(m.name).toBe("WHSCOMPLY");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/dashboard");
    expect(m.scope).toBe("/");
    expect(m.id).toBeTruthy();
    expect(m.lang).toBe("en-AU");
  });

  it("lists real PNG icons at 192 and 512, plus a maskable one", () => {
    const icons = m.icons ?? [];
    for (const size of ["192x192", "512x512"]) expect(icons.some((i) => i.sizes === size && i.type === "image/png" && i.purpose === "any"), size).toBe(true);
    expect(icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512")).toBe(true);
    for (const i of icons.filter((x) => x.type === "image/png")) {
      const file = publicFile(i.src);
      expect(existsSync(file), i.src).toBe(true);
      expect(pngSize(file), i.src).toBe(i.sizes);
    }
  });

  it("has an iPhone touch icon, the offline page and the service worker in public", () => {
    expect(pngSize(publicFile("/icons/apple-touch-icon.png"))).toBe("180x180");
    expect(existsSync(publicFile("/offline.html"))).toBe(true);
    expect(existsSync(publicFile("/sw.js"))).toBe(true);
  });

  it("only links shortcuts to pages inside the app", () => {
    for (const s of m.shortcuts ?? []) expect(s.url.startsWith("/dashboard"), s.name).toBe(true);
  });
});

/* ---------- the service worker, run in a sandbox with a fake cache and network ---------- */

const ORIGIN = "https://app.test";

function boot(online = true) {
  const store = new Map<string, Map<string, unknown>>();
  const cacheOf = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const c = store.get(name)!;
    return {
      match: async (req: { url?: string } | string, opts?: { ignoreSearch?: boolean }) => {
        const key = typeof req === "string" ? req : req.url!;
        const norm = (u: string) => (opts?.ignoreSearch ? u.split("?")[0] : u);
        for (const [k, v] of c) if (norm(k) === norm(key.startsWith("http") ? key : ORIGIN + key)) return v;
        return undefined;
      },
      put: async (req: { url: string }, res: unknown) => void c.set(req.url, res),
      add: async () => {},
      addAll: async (urls: string[]) => urls.forEach((u) => c.set(ORIGIN + u, new Response("cached"))),
      keys: async () => [...c.keys()].map((url) => ({ url })),
      delete: async (req: { url: string }) => c.delete(req.url),
    };
  };
  const caches = {
    open: async (n: string) => cacheOf(n),
    keys: async () => [...store.keys()],
    delete: async (n: string) => store.delete(n),
    match: async (req: string) => {
      for (const n of store.keys()) {
        const hit = await cacheOf(n).match(req);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  const network = { online, calls: [] as string[], redirected: false };
  const fetchFn = async (req: { url: string }) => {
    network.calls.push(req.url);
    if (!network.online) throw new TypeError("offline");
    const res = new Response(`live ${req.url}`, { status: 200 });
    Object.defineProperty(res, "type", { value: "basic" });
    Object.defineProperty(res, "redirected", { value: network.redirected });
    return res;
  };
  const handlers: Record<string, (e: unknown) => void> = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (t: string, h: (e: unknown) => void) => (handlers[t] = h),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const ctx = vm.createContext({ self, caches, fetch: fetchFn, URL, Response, Promise, console });
  vm.runInContext(readFileSync(publicFile("/sw.js"), "utf8"), ctx);

  const waits: Promise<unknown>[] = [];
  const lifecycle = async (type: "install" | "activate") => {
    handlers[type]({ waitUntil: (p: Promise<unknown>) => waits.push(p) });
    await Promise.all(waits.splice(0));
  };
  const request = (path: string, init: { method?: string; mode?: string; origin?: string } = {}) => {
    let responded: Promise<Response> | null = null;
    handlers.fetch({
      request: { method: init.method ?? "GET", url: `${init.origin ?? ORIGIN}${path}`, mode: init.mode ?? "no-cors" },
      respondWith: (p: Promise<Response>) => (responded = p),
    });
    return responded as Promise<Response> | null;
  };
  return { store, network, self, lifecycle, request };
}

describe("service worker", () => {
  it("keeps the offline page and icons when it installs, and takes over straight away", async () => {
    const sw = boot();
    await sw.lifecycle("install");
    const names = [...sw.store.keys()];
    expect(names.some((n) => n.startsWith("whs-static-"))).toBe(true);
    expect(sw.self.skipWaiting).toHaveBeenCalled();
    expect([...sw.store.get(names[0])!.keys()].some((k) => k.endsWith("/offline.html"))).toBe(true);
  });

  it("removes its own old caches when it activates, and leaves other people's alone", async () => {
    const sw = boot();
    sw.store.set("whs-static-v0", new Map());
    sw.store.set("whs-pages-v0", new Map());
    sw.store.set("something-else", new Map());
    await sw.lifecycle("activate");
    expect(sw.store.has("whs-static-v0")).toBe(false);
    expect(sw.store.has("whs-pages-v0")).toBe(false);
    expect(sw.store.has("something-else")).toBe(true);
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });

  it("never touches the AI or any other server route, other sites, or anything that is not a GET", () => {
    const sw = boot();
    expect(sw.request("/api/ai/chat")).toBeNull();
    expect(sw.request("/api/ai/status")).toBeNull();
    expect(sw.request("/dashboard", { method: "POST", mode: "navigate" })).toBeNull();
    expect(sw.request("/x.png", { origin: "https://cdn.example.com" })).toBeNull();
    expect(sw.request("/sw.js")).toBeNull();
    expect(sw.request("/dashboard/projects?_rsc=abc")).toBeNull(); // Next's own data requests go straight to the network
  });

  it("shows the live page when there is signal, and keeps a copy", async () => {
    const sw = boot();
    const res = await sw.request("/dashboard/projects", { mode: "navigate" })!;
    expect(await res.text()).toBe(`live ${ORIGIN}/dashboard/projects`);
    sw.network.online = false;
    const again = await sw.request("/dashboard/projects", { mode: "navigate" })!;
    expect(await again.text()).toBe(`live ${ORIGIN}/dashboard/projects`); // the saved copy
  });

  it("falls back to the offline page for a page it has never seen", async () => {
    const sw = boot(false);
    await sw.lifecycle("install");
    const res = await sw.request("/dashboard/never-visited", { mode: "navigate" })!;
    expect(await res.text()).toBe("cached"); // the offline page saved at install
  });

  it("does not save a redirected page, because a navigation cannot be answered with one", async () => {
    const sw = boot();
    sw.network.redirected = true;
    await sw.request("/dashboard", { mode: "navigate" })!;
    sw.network.online = false;
    const res = await sw.request("/dashboard", { mode: "navigate" })!;
    expect(res.status).toBe(503);
  });

  it("serves build files and images from the saved copy after the first time", async () => {
    const sw = boot();
    await sw.request("/_next/static/chunks/app-abc123.js")!;
    await sw.request("/_next/static/chunks/app-abc123.js")!;
    await sw.request("/icons/icon-192.png")!;
    expect(sw.network.calls.filter((u) => u.endsWith("app-abc123.js"))).toHaveLength(1);
  });
});
