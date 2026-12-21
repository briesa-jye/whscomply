"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/dashboard/quotes", "Overview"],
  ["/dashboard/quotes/pipeline", "Pipeline"],
  ["/dashboard/quotes/list", "Quotes"],
  ["/dashboard/quotes/tenders", "Trades"],
  ["/dashboard/quotes/rates", "Rates"],
] as const;

/** On a phone there is no sidebar, so the quoting pages get a strip of tabs. */
export default function QuotesLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const here = (href: string) => (href === "/dashboard/quotes" ? path === href : path.startsWith(href));
  return (
    <>
      <nav aria-label="Quotes" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1 lg:hidden print:hidden">
        {TABS.map(([href, label]) => (
          <Link key={href} href={href} aria-current={here(href) ? "page" : undefined} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${here(href) ? "bg-ink text-bg" : "bg-tint text-ink-soft"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
