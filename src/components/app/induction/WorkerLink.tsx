"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import qrcode from "qrcode-generator";
import { btnLight } from "@/components/app/ui";

const never = () => () => {};

/** The address a worker opens to do a site's induction on their own phone, with a QR code to put on the gate sign and a copy button to send it ahead. */
export function inductionLink(origin: string, projectId: string, workerId?: string) {
  return `${origin}/induct/${projectId}${workerId ? `?w=${encodeURIComponent(workerId)}` : ""}`;
}

export function useOrigin() {
  return useSyncExternalStore(never, () => window.location.origin, () => "");
}

export function CopyLink({ url, label = "Copy link", className = btnLight }: { url: string; label?: string; className?: string }) {
  const [done, setDone] = useState<"" | "copied" | "failed">("");
  return (
    <button
      type="button"
      disabled={!url}
      className={`${className} disabled:opacity-40`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setDone("copied");
        } catch {
          setDone("failed");
        }
        setTimeout(() => setDone(""), 2500);
      }}
    >
      {done === "copied" ? "Copied" : done === "failed" ? "Could not copy" : label}
    </button>
  );
}

export function WorkerLink({ projectId, siteName }: { projectId: string; siteName: string }) {
  const origin = useOrigin();
  const url = origin ? inductionLink(origin, projectId) : "";
  const svg = useMemo(() => {
    if (!url) return "";
    const q = qrcode(0, "M");
    q.addData(url);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [url]);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {svg && <div role="img" aria-label={`QR code for the ${siteName} induction`} className="h-28 w-28 shrink-0 rounded-lg border border-line bg-white p-1" dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="min-w-0 space-y-2 text-sm">
        <p className="font-semibold">Worker link</p>
        <p className="max-w-xs break-all text-xs text-ink-soft">{url || "…"}</p>
        <CopyLink url={url} />
      </div>
    </div>
  );
}
