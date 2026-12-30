"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Marketing pages get the navbar and footer; the app dashboard brings its own shell. */
export function SiteChrome({
  nav,
  footer,
  children,
}: {
  nav: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  const path = usePathname();
  const inApp =
    path.startsWith("/dashboard") ||
    path.startsWith("/portal") ||
    path === "/me" ||
    path.startsWith("/me/");
  const auth = path === "/login" || path === "/signup" || path === "/account" || path === "/admin" || path.startsWith("/invite/") || path.startsWith("/induct/") || path === "/q";
  if (auth) return <main className="flex-1">{children}</main>;
  if (inApp) return <main className="flex-1">{children}</main>;
  return (
    <div className="site flex flex-1 flex-col">
      {nav}
      <main className="flex-1 pt-20 sm:pt-24">{children}</main>
      {footer}
    </div>
  );
}
