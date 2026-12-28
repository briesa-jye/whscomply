"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ACCEPT,
  deleteFile,
  formatSize,
  getFile,
  openFile,
  prepareImage,
  saveAttachment,
  type Attachment,
} from "@/lib/files";
import { createPortal } from "react-dom";
import { Icon } from "../Icons";

/** Small preview for an image attachment, read back from this browser's storage. */
export function Thumb({
  a,
  className = "h-14 w-14",
  onOpen,
}: {
  a: Attachment;
  className?: string;
  /** what tapping it does. By default it opens the file in a new tab. */
  onOpen?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    let u: string | null = null;
    let live = true;
    if (a.mime.startsWith("image/"))
      getFile(a.id)
        .then((b) => {
          if (b && live) {
            u = URL.createObjectURL(b);
            setUrl(u);
          }
        })
        .catch(() => {});
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [a.id, a.mime]);

  return (
    <>
    {full && url && <FullPhoto url={url} name={a.name} onClose={() => setFull(false)} />}
    <button
      type="button"
      onClick={() => (onOpen ? onOpen() : url ? setFull(true) : void openFile(a.id, a.name))}
      aria-label={`Open ${a.name}`}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-tint ${className}`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <Icon name="file" className="h-5 w-5 text-ink-soft" />
      )}
    </button>
    </>
  );
}

/** A photo filling the screen. Tap it to zoom in and out. */
function FullPhoto({ url, name, onClose }: { url: string; name: string; onClose: () => void }) {
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={name} className="fixed inset-0 z-[80] bg-black/95">
      <div className={`h-full w-full ${zoomed ? "overflow-auto" : "flex items-center justify-center overflow-hidden p-3"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt={name} onClick={() => setZoomed(!zoomed)} className={zoomed ? "w-[250%] max-w-none" : "max-h-full max-w-full object-contain"} />
      </div>
      <button type="button" aria-label="Close photo" onClick={onClose} className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white">
        <Icon name="close" className="h-6 w-6" />
      </button>
    </div>,
    document.body,
  );
}

/** A plain picture for list rows (not clickable, so it can sit inside a link). Shows a placeholder when there is no photo. */
export function Photo({
  a,
  className = "h-16 w-16",
}: {
  a?: Attachment;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!a || !a.mime.startsWith("image/")) return;
    let u: string | null = null;
    let live = true;
    getFile(a.id)
      .then((b) => {
        if (b && live) {
          u = URL.createObjectURL(b);
          setUrl(u);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [a]);

  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-tint ${className}`}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex flex-col items-center gap-0.5 px-1 text-center text-[10px] leading-tight text-ink-soft">
          <Icon name="settings" className="h-5 w-5" />
          {a ? "" : "No photo"}
        </span>
      )}
    </span>
  );
}

export function AttachmentStrip({ files }: { files?: Attachment[] }) {
  if (!files?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {files.map((f) => (
        <Thumb key={f.id} a={f} />
      ))}
    </div>
  );
}

/**
 * Add and remove photos and files on a record. The record keeps only their names; see lib/files.ts for where the files go.
 * On a phone there is a button straight to the camera. `compact` is for rows of a list, where the phone's own
 * menu offers the camera or the library.
 */
export function AttachField({
  files,
  onChange,
  label = "Add photos or files",
  accept = `image/*,${ACCEPT}`,
  disabled,
  compact = false,
  gallery = false,
}: {
  files: Attachment[];
  onChange: (next: Attachment[]) => void;
  label?: string;
  accept?: string;
  disabled?: boolean;
  compact?: boolean;
  /** large pictures in a grid, without the file names */
  gallery?: boolean;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const images = accept.includes("image");

  async function add(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    setErr("");
    setBusy(true);
    const saved: Attachment[] = [];
    try {
      // phone photos are shrunk first, so they fit and do not fill the device
      for (const f of picked) saved.push(await saveAttachment(await prepareImage(f)));
    } catch (x) {
      setErr((x as Error).message || "Could not save that file.");
    }
    if (saved.length) onChange([...files, ...saved]);
    setBusy(false);
  }

  const button = compact
    ? "flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold disabled:opacity-50"
    : "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-ink-soft/50 px-4 text-sm font-semibold text-ink-soft hover:border-ink hover:text-ink disabled:opacity-50 max-lg:flex-1";

  return (
    <div className="space-y-2">
      {files.length > 0 && (
        <div className={gallery ? "grid grid-cols-2 gap-3 @xl:grid-cols-3" : "flex flex-wrap gap-3"}>
          {files.map((f) => (
            <div key={f.id} className="relative">
              <Thumb a={f} className={gallery ? "aspect-[4/3] w-full !rounded-xl" : compact ? "h-14 w-14" : "h-20 w-20"} />
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => {
                    if (compact && !window.confirm("Remove this from the record?")) return;
                    void deleteFile(f.id).catch(() => {});
                    onChange(files.filter((x) => x.id !== f.id));
                  }}
                  className={`absolute flex h-10 w-10 items-center justify-center ${gallery ? "right-0.5 top-0.5" : "-right-4 -top-4"}`}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-bg shadow">
                    <Icon name="close" className="h-3.5 w-3.5" />
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          {images && !compact && (
            <button type="button" disabled={busy} onClick={() => camera.current?.click()} className={`${button} border-solid !border-ink !text-ink lg:hidden`}>
              <Icon name="camera" className="h-5 w-5" /> {busy ? "Saving…" : "Take photo"}
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => library.current?.click()} className={button}>
            <Icon name={compact ? "camera" : "plus"} className="h-4 w-4" /> {busy ? "Saving…" : label}
          </button>
        </div>
      )}
      {!compact && !gallery && files.length > 0 && (
        <p className="text-[11px] text-ink-soft max-lg:hidden">{files.map((f) => `${f.name} ${formatSize(f.size)}`).join(" · ")}</p>
      )}
      {err && (
        <p role="alert" className="text-xs font-semibold">
          {err}
        </p>
      )}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={add} />
      <input ref={library} type="file" multiple accept={accept} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={add} />
    </div>
  );
}
