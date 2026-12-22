"use client";

import { useState } from "react";
import { subInviteEmail, mailtoHref } from "@/lib/invite-email";
import { invitePath } from "@/lib/invites";
import { useStore } from "./DemoStore";
import { useOrigin } from "./induction/WorkerLink";
import { btnLight } from "./ui";

/**
 * The link a subcontractor uses to join a project: copy it, or open the mail app with the invitation written to their
 * representative (the email they sign up with). If copying is blocked, the link is shown to select by hand.
 */
export function CopyInvite({ id }: { id: string }) {
  const s = useStore();
  const [state, setState] = useState<"" | "copied" | "show">("");
  const invite = s.invites.find((i) => i.id === id);
  const sub = s.subs.find((x) => x.id === invite?.subId);
  const project = s.projects.find((p) => p.id === invite?.projectId);
  const origin = useOrigin();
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
      {sub?.email && project && (
        <a
          className={`${btnLight} !px-3 !py-1.5 text-xs`}
          title={`Opens your email to ${sub.email} with the invitation ready to send`}
          href={origin ? mailtoHref(sub.email, subInviteEmail({ builder: s.settings.company.name, subName: sub.name, contact: sub.contact, projectName: project.name, link: `${origin}${invitePath(id)}`, email: sub.email })) : undefined}
        >
          Email it
        </a>
      )}
      <a href={invitePath(id)} target="_blank" rel="noreferrer" className="text-xs font-semibold underline">
        Preview
      </a>
      {state === "show" && <input readOnly aria-label="Invite link" value={url()} onFocus={(e) => e.target.select()} className="w-64 rounded-lg border border-line bg-bg px-2 py-1 text-xs" />}
    </span>
  );
}
