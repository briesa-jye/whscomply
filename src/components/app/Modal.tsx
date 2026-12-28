"use client";

import { pageScrollTo, pageScrollTop } from "@/lib/scroll";
import { Icon } from "../Icons";
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Card, PageHeading } from "./ui";

/*
 * Creation and entry flows are full pages, not pop-up bubbles.
 *
 * `Modal` keeps its old name and props so every flow that used a dialog keeps working, but it now
 * draws a full page: the page content is hidden, the form takes its place inside the app layout
 * (sidebar and top bar stay), and a Back link returns to where it was opened. The browser's back
 * button does the same, and Escape closes it.
 *
 * It renders into `#flow-host`, which the dashboard and portal layouts place beside `#page-body`,
 * so it works wherever a page opens one, including from components nested inside a tab.
 *
 * Opening adds one browser history entry so Back returns to the list rather than leaving the
 * section. Flows that open one after another (a form, then its confirmation) share that entry.
 */

type Active = { id: string; close: () => void };

const noop = () => () => {};
/** The element forms are drawn into, or "inline" when a layout has none. Null on the server. */
const findHost = () => document.getElementById("flow-host") ?? "inline";
const noHost = () => null;

const active: Active[] = [];
let owned: string | null = null;
let scrollY = 0;
let listening = false;
/** history entries whose form has closed but which stay behind a page the form navigated to */
const stale = new Set<string>();
let navigating = false;

/**
 * Call just before a form's save navigates to another page. The history entry the form added is
 * then left alone, because stepping back would cancel the navigation. It skips itself later.
 */
export function flowNavigates() {
  navigating = true;
}

function onPop() {
  const mark = window.history.state?.__flow;
  if (mark && stale.has(mark)) {
    // back onto an entry whose form is already closed: keep going to the page before it
    window.history.back();
    return;
  }
  if (!owned || mark === owned) return;
  // the person went back past our entry: close what is open
  owned = null;
  [...active].reverse().forEach((a) => a.close());
}

function open(id: string) {
  if (active.length === 0) {
    scrollY = pageScrollTop();
    document.body.dataset.flowOpen = "1";
    pageScrollTo(0);
  }
  active.push({ id, close: () => {} });
  if (!owned) {
    owned = id;
    // Next.js keeps its own history state when it is passed through pushState
    window.history.pushState(
      { ...window.history.state, __flow: id },
      "",
      window.location.href,
    );
    if (!listening) {
      listening = true;
      window.addEventListener("popstate", onPop);
    }
  }
}

function leave(id: string) {
  const i = active.findIndex((a) => a.id === id);
  if (i >= 0) active.splice(i, 1);
  // wait a tick: a flow that is replaced by another one must not pop the entry
  setTimeout(() => {
    if (active.length > 0) return;
    delete document.body.dataset.flowOpen;
    pageScrollTo(scrollY);
    if (owned) {
      const mine = owned;
      owned = null;
      if (navigating) {
        navigating = false;
        stale.add(mine);
      } else if (window.history.state?.__flow === mine) {
        // only step back if we are still on our own entry, not after navigating elsewhere
        window.history.back();
      } else {
        // the person followed a link while the form was open: the entry stays behind the page
        // they went to, so skip it if they come back past it
        stale.add(mine);
      }
    }
  }, 0);
}

export function Modal({
  title,
  sub,
  onClose,
  children,
  wide = false,
  bare = false,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  /** lays the page out itself, in its own cards */
  bare?: boolean;
}) {
  const id = useId();
  const host = useSyncExternalStore<HTMLElement | "inline" | null>(
    noop,
    findHost,
    noHost,
  );
  const closeRef = useRef(onClose);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!host) return;
    const inHost = host !== "inline";
    if (inHost) {
      open(id);
      const me = active.find((a) => a.id === id);
      if (me) me.close = () => closeRef.current();
    }
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && closeRef.current();
    document.addEventListener("keydown", onKey);
    box.current
      ?.querySelector<HTMLElement>("input,select,textarea")
      ?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      if (inHost) leave(id);
    };
  }, [host, id]);

  if (!host) return null;

  const page = (
    <section ref={box} aria-label={title}>
      <button
        type="button"
        onClick={onClose}
        className="mb-3 inline-block text-xs font-semibold underline max-lg:mb-1 max-lg:flex max-lg:min-h-11 max-lg:items-center max-lg:gap-1 max-lg:text-base max-lg:no-underline"
      >
        <Icon name="arrow" className="h-5 w-5 rotate-180 lg:hidden" />
        Back
      </button>
      <PageHeading title={title} sub={sub} />
      {bare ? (
        <div className="@container max-w-6xl">{children}</div>
      ) : (
      <Card className={wide ? "max-w-6xl" : "max-w-4xl"}>
        <div className="p-5 max-lg:p-4">{children}</div>
      </Card>
      )}
    </section>
  );

  return host === "inline" ? page : createPortal(page, host);
}
