"use client";

import { useState } from "react";
import { invitePath } from "@/lib/invites";
import { btnLight } from "./ui";

/** Copy the link a subcontractor uses to join a project. If copying is blocked, the link is shown to select by hand. */
export function CopyInvite({ id }: { id: string }) {
  const [state, setState] = useState<"" | "copied" | "show">("");
  const url = () => `${window.location.origin}${invitePath(id)}`;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={`${btnLight} !px-3 !py-1.5 text-xs`}
        onClick={() => navigator.clipboard.writeText(url()).then(() => setState("copied"), () => setState("show"))}
      >
        {state === "copied" ? "Link copied" : "Copy invite link"}
      </button>
      <a href={invitePath(id)} target="_blank" rel="noreferrer" className="text-xs font-semibold underline">
        Preview
      </a>
      {state === "show" && <input readOnly aria-label="Invite link" value={url()} onFocus={(e) => e.target.select()} className="w-64 rounded-lg border border-line bg-bg px-2 py-1 text-xs" />}
    </span>
  );
}
