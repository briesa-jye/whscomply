"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { prepareImage, saveAttachment } from "@/lib/files";
import { SITE_PHOTO_TAGS } from "@/lib/data";
import { Icon } from "../Icons";
import { useScope } from "./DemoStore";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { btnDark, btnLight, Field, field } from "./ui";

/**
 * Taking site photos. One host sits in the dashboard shell and owns the two hidden file inputs: the camera (which opens the
 * phone's camera straight away) and the library. Anything can start a photo by calling takePhoto() or pickPhotos().
 */

let host: { camera: () => void; library: () => void } | null = null;
export const takePhoto = () => host?.camera();
export const pickPhotos = () => host?.library();

export function PhotoCaptureHost() {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [toast, setToast] = useState<{ n: number } | null>(null);
  // a worker profile has no photo gallery to link to
  const worker = useScope().settings.account === "worker";

  useEffect(() => {
    host = { camera: () => camera.current?.click(), library: () => library.current?.click() };
    return () => {
      host = null;
    };
  }, []);

  const picked = (list: FileList | null, input: HTMLInputElement) => {
    const got = Array.from(list ?? []).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    input.value = "";
    if (got.length) setFiles(got);
  };

  return (
    <>
      {/* capture="environment" asks a phone for its back camera; a computer just opens the file picker */}
      <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => picked(e.target.files, e.target)} />
      <input ref={library} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => picked(e.target.files, e.target)} />

      {files.length > 0 && (
        <PhotoSheet
          files={files}
          onClose={() => setFiles([])}
          onSaved={(n, another) => {
            setFiles([]);
            setToast({ n });
            window.setTimeout(() => setToast(null), 5000);
            if (another) window.setTimeout(() => host?.camera(), 350);
          }}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-bg shadow-2xl lg:bottom-6"
        >
          <span className="flex items-center gap-2 font-semibold">
            <Icon name="check" className="h-4 w-4" /> {toast.n === 1 ? "Photo saved" : `${toast.n} photos saved`}
          </span>
          {!worker && (
            <Link href="/dashboard/photos" onClick={() => setToast(null)} className="font-semibold underline">
              View photos
            </Link>
          )}
        </div>
      )}
    </>
  );
}

function PhotoSheet({ files, onClose, onSaved }: { files: File[]; onClose: () => void; onSaved: (n: number, another: boolean) => void }) {
  const s = useScope();
  const worker = s.settings.account === "worker" ? s.workers.find((w) => w.id === s.settings.workerId) : undefined;
  const open = s.projects.filter((p) => !p.closedAt && (!worker || worker.projects.includes(p.id)));
  const [projectId, setProjectId] = useState(() => (!s.all && open.some((p) => p.id === s.scopeId) ? s.scopeId : (open[0]?.id ?? "")));
  const [tag, setTag] = useState(SITE_PHOTO_TAGS[0]);
  const [location, setLocation] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const project = open.find((p) => p.id === projectId);

  async function save(another: boolean) {
    if (!projectId) return setErr("Pick the project.");
    setErr("");
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(files.length > 1 ? `Saving ${i + 1} of ${files.length}` : "Saving");
        const att = await saveAttachment(await prepareImage(files[i]));
        s.addSitePhoto({ projectId, file: att, tag, location, caption: caption.trim() });
      }
      onSaved(files.length, another);
    } catch (e) {
      setBusy(null);
      setErr((e as Error).message || "Could not save the photo.");
    }
  }

  return (
    <Modal title={files.length === 1 ? "Save this photo" : `Save ${files.length} photos`} sub="Say what it shows so it can be found later" onClose={onClose}>
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-tint">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[0]} alt="Preview of the photo" className="mx-auto max-h-[30dvh] w-full object-contain" />
          {files.length > 1 && <span className="absolute right-2 top-2 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-bg">{files.length} photos</span>}
        </div>

        <fieldset>
          <legend className="text-sm font-medium">What is it?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {SITE_PHOTO_TAGS.map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => setTag(t)}
                className={`rounded-full px-4 py-2.5 text-sm font-semibold ${tag === t ? "bg-ink text-bg" : "bg-tint text-ink-soft"}`}
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Project">
            <Select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setLocation("");
              }}
              className={field}
            >
              {open.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Level or area" hint="optional">
            <Select value={location} onChange={(e) => setLocation(e.target.value)} className={field}>
              <option value="">Not specified</option>
              {(project?.locations ?? []).map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Note" hint="optional">
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="Edge protection missing on the north side" className={field} />
        </Field>

        {err && (
          <p role="alert" className="rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">
            {err}
          </p>
        )}

        <div className="sticky bottom-0 -mx-6 -mb-6 grid gap-2 border-t border-line bg-surface px-6 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:flex sm:justify-end">
          {files.length === 1 && (
            <button type="button" onClick={() => void save(true)} disabled={!!busy} className={`${btnLight} justify-center`}>
              <Icon name="plus" className="h-4 w-4" /> Save and take another
            </button>
          )}
          <button type="button" onClick={() => void save(false)} disabled={!!busy} className={`${btnDark} justify-center disabled:opacity-60`}>
            {busy ?? "Save photo"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
