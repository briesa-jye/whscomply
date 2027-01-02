"use client";

import type { ReactNode } from "react";
import { useInApp } from "@/lib/in-app";

/** Shows what is inside only on the website, not in the iPhone or Android app. */
export function OutsideApp({ children }: { children: ReactNode }) {
  return useInApp() ? null : children;
}
