"use client";

import { useSyncExternalStore } from "react";
import { me, ROLES, type Role } from "@/lib/data";

/**
 * This version of WHSComply has no real sign-in roles, so the demo lets you try the module as each role.
 * The choice is kept in this browser only and does not change who the audit log records.
 */
const KEY = "whscomply-env-role";
const listeners = new Set<() => void>();

function read(): Role {
  try {
    const v = localStorage.getItem(KEY);
    if (v && (ROLES as string[]).includes(v)) return v as Role;
  } catch {
    // storage blocked: use the default
  }
  return me.role as Role;
}

export function setEnvRole(r: Role) {
  try {
    localStorage.setItem(KEY, r);
  } catch {
    // ignore
  }
  listeners.forEach((l) => l());
}

export function useEnvRole(): Role {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    read,
    () => me.role as Role,
  );
}
