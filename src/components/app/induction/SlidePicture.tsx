"use client";

import { useEffect, useState } from "react";
import { getFile, type Attachment } from "@/lib/files";

/** A slide's picture, read back from this browser's storage and shown at full width. */
export function SlidePicture({ a }: { a: Attachment }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let u: string | null = null;
    let live = true;
    getFile(a.id)
      .then((b) => {
        if (!live) return;
        if (!b) return setMissing(true);
        u = URL.createObjectURL(b);
        setUrl(u);
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [a.id]);
  if (missing) return <p className="rounded-xl border border-dashed border-line p-4 text-sm text-ink-soft">A picture on this slide is no longer in this browser.</p>;
  if (!url) return <div className="h-40 animate-pulse rounded-xl bg-tint" aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={a.name} className="max-h-[60vh] w-full rounded-xl border border-line object-contain" />;
}
