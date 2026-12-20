/**
 * On a large screen the product's page scrolls inside its white panel, so the panel's border stays in view all the way
 * round. On a phone the whole window scrolls. These pick whichever one is scrolling.
 */
export const PAGE_SCROLL_ID = "page-scroll";

const panel = (): HTMLElement | null =>
  typeof document !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
    ? document.getElementById(PAGE_SCROLL_ID)
    : null;

export const pageScrollTop = () => panel()?.scrollTop ?? window.scrollY;

export function pageScrollTo(top: number, smooth = false) {
  const el = panel();
  const behavior = smooth ? "smooth" : "auto";
  if (el) el.scrollTo({ top, behavior });
  else window.scrollTo({ top, behavior });
}
