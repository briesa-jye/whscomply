/**
 * Takes the screenshots for the visual walkthroughs in Help, and records where each arrow points.
 * Run it again whenever a screen changes:
 *
 *   npm run build && npx next start -p 3150      (in one terminal)
 *   node scripts/help-shots.mjs                  (in another)
 *
 * It drives Google Chrome directly, so nothing needs installing. It writes public/help/*.webp and
 * src/lib/help-visuals.json. Set CHROME to the browser's path if it is somewhere else, BASE for another
 * address, and ONLY=swms,incidents to retake a few guides.
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUIDES } from "./help-guides.mjs";

const BASE = process.env.BASE ?? "http://localhost:3150";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = Number(process.env.PORT ?? 9477);
const only = process.env.ONLY?.split(",");
const VIEWS = {
  desktop: { width: 1280, height: 800, deviceScaleFactor: 1.25, mobile: false },
  phone: { width: 390, height: 720, deviceScaleFactor: 2, mobile: true },
};

const profile = mkdtempSync(join(tmpdir(), "help-shots-"));
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 240 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page");
  } catch {
    // not up yet
  }
}
if (!target) throw new Error("Chrome did not start");
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waits = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  waits.get(m.id)?.(m);
  waits.delete(m.id);
};
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const n = ++id;
    waits.set(n, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "eval failed");
  return r.result.value;
};

/** Runs inside the page: the element a mark or a click means. */
const FIND = `(q) => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const norm = (s) => (s || "").replace(/\\s+/g, " ").trim().toLowerCase();
  const flow = document.querySelector("#flow-host");
  const roots = [flow && flow.childElementCount ? flow : document.querySelector("#page-body"), document].filter(Boolean);
  const match = (list, want, text) => list.find((e) => text(e) === want) || list.find((e) => text(e).startsWith(want));
  if (q.css) return [...document.querySelectorAll(q.css)].find(seen);
  if (q.nav) return match([...document.querySelectorAll("aside nav a")].filter(seen), norm(q.nav), (e) => norm(e.innerText));
  for (const root of roots) {
    const all = (s) => [...root.querySelectorAll(s)].filter(seen);
    let found;
    if (q.t) found = match(all("button, a, [role=tab], [role=option], [role=menuitem], summary, label"), norm(q.t), (e) => norm(e.getAttribute("aria-label") || e.innerText));
    if (q.f) found = match(all("label"), norm(q.f), (e) => norm(e.innerText)) || match(all("input, textarea, select, [role=combobox]"), norm(q.f), (e) => norm(e.getAttribute("aria-label") || e.placeholder));
    if (q.h) {
      const head = match(all("h1, h2, h3, legend, p"), norm(q.h), (e) => norm(e.innerText));
      found = head && (head.closest(".rounded-2xl, section, fieldset") || head);
    }
    if (found) return found;
  }
}`;

const goto = async (path) => {
  await send("Page.navigate", { url: BASE + path });
  for (let i = 0; i < 60; i++) {
    await sleep(100);
    if (await evaluate(`document.readyState === "complete" && !!document.querySelector("#page-body")`).catch(() => false)) break;
  }
  await sleep(900);
};

const tidy = () =>
  evaluate(`(() => {
    // the demo banner and the install prompt are noise in a how-to picture
    for (const e of document.querySelectorAll("div")) if (e.firstElementChild && /^You are viewing a demo workspace/.test(e.innerText) && e.innerText.length < 220) e.style.display = "none";
  })()`);

mkdirSync("public/help", { recursive: true });
const data = only ? JSON.parse(readFileSync("src/lib/help-visuals.json", "utf8")) : {};
const problems = [];
await send("Page.enable");
// the install prompt would sit on top of the phone screens
await send("Page.addScriptToEvaluateOnNewDocument", { source: `try { localStorage.setItem("whscomply-install-dismissed", "1"); } catch {}` });

for (const [guide, steps] of Object.entries(GUIDES)) {
  if (only && !only.includes(guide)) continue;
  data[guide] = steps.map((s) => ({ title: s.title, text: s.text }));
  for (const [view, size] of Object.entries(VIEWS)) {
    await send("Emulation.setDeviceMetricsOverride", size);
    for (const [n, step] of steps.entries()) {
      const s = view === "phone" ? { ...step, ...step.phone } : step;
      if (s.go) await goto(s.go);
      await tidy();
      for (const click of s.click ?? []) {
        const ok = await evaluate(`(() => { const e = (${FIND})(${JSON.stringify(click)}); if (!e) return false; (e.matches("label") ? e.querySelector("button, input, select") || e : e).click(); return true; })()`);
        if (!ok) problems.push(`${guide} ${n + 1} ${view}: nothing to click for ${JSON.stringify(click)}`);
        await sleep(900);
      }
      // type into fields: {f: label or placeholder, or css: selector, v: what to type}
      for (const fill of s.fill ?? []) {
        const ok = await evaluate(`(() => {
          const e = (${FIND})(${JSON.stringify(fill)});
          if (!e) return false;
          const c = e.matches("input, textarea") ? e : e.control || e.querySelector("input, textarea") || e.parentElement?.querySelector("input, textarea");
          if (!c) return false;
          c.focus();
          const proto = c.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
          Object.getOwnPropertyDescriptor(proto.prototype, "value").set.call(c, ${JSON.stringify(fill.v)});
          c.dispatchEvent(new Event("input", { bubbles: true }));
          return true;
        })()`);
        if (!ok) problems.push(`${guide} ${n + 1} ${view}: nothing to fill for ${JSON.stringify(fill)}`);
        await sleep(fill.wait ?? 500);
      }
      await tidy();
      const marks = (s.marks ?? []).filter((m) => !m.on || m.on === view);
      // centre everything being pointed at on the page; the sidebar scrolls on its own
      await evaluate(`(() => {
        const find = ${FIND};
        window.scrollTo(0, 0);
        const rects = ${JSON.stringify(marks.filter((m) => !m.nav))}.map((m) => find(m)?.getBoundingClientRect()).filter(Boolean);
        if (rects.length) {
          const top = Math.min(...rects.map((r) => r.top));
          const bottom = Math.max(...rects.map((r) => Math.min(r.bottom, r.top + 300)));
          if (bottom > innerHeight * 0.85) window.scrollBy(0, Math.min(top - 90, (top + bottom) / 2 - innerHeight / 2));
        }
        for (const m of ${JSON.stringify(marks.filter((m) => m.nav))}) find(m)?.scrollIntoView({ block: "nearest" });
      })()`);
      await sleep(350);
      const boxes = [];
      for (const m of marks) {
        const box = await evaluate(`(() => { const e = (${FIND})(${JSON.stringify(m)}); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight]; })()`);
        if (!box) problems.push(`${guide} ${n + 1} ${view}: not found ${JSON.stringify(m)}`);
        else if (box[1] < -0.01 || box[1] + Math.min(box[3], 0.2) > 1.01) problems.push(`${guide} ${n + 1} ${view}: off screen ${JSON.stringify(m)}`);
        else {
          const x = Math.max(0, box[0]);
          const y = Math.max(0, box[1]);
          boxes.push({ say: m.say, box: [x, y, Math.min(1 - x, box[2]), Math.min(1 - y, box[3])].map((v) => Math.round(v * 10000) / 10000) });
        }
      }
      const shot = await send("Page.captureScreenshot", { format: "webp", quality: 72 });
      const file = `${guide}-${n + 1}-${view}.webp`;
      writeFileSync(`public/help/${file}`, Buffer.from(shot.data, "base64"));
      data[guide][n][view] = { src: `/help/${file}`, width: size.width, height: size.height, marks: boxes };
    }
  }
  console.log("done", guide);
}

writeFileSync("src/lib/help-visuals.json", JSON.stringify(data, null, 1) + "\n");
ws.close();
chrome.kill();
await sleep(500);
rmSync(profile, { recursive: true, force: true });
console.log(problems.length ? `\n${problems.length} problems:\n${problems.join("\n")}` : "\nall marks found");
