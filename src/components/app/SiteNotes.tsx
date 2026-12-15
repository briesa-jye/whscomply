"use client";

import type { Attachment } from "@/lib/files";
import { AttachField, AttachmentStrip } from "@/components/app/Attachments";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { SELF_ID, type SiteNote } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { useStore } from "./DemoStore";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { btnDark, Card, CardHead, Field, field } from "./ui";

/** A quick note or update from site. It starts on the site the person is checked in to. */
export function NoteModal({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const worker = s.settings.account === "worker" ? s.workers.find((w) => w.id === s.settings.workerId) : undefined;
  const open = s.projects.filter((p) => !p.closedAt && (!worker || worker.projects.includes(p.id)));
  const here = open.find((p) => p.onSite.includes(worker?.id ?? SELF_ID));
  const [projectId, setProjectId] = useState(() => here?.id ?? open.find((p) => p.id === s.projectId)?.id ?? open[0]?.id ?? "");
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const empty = !text.trim() && !photos.length;

  return (
    <Modal title="Site note" sub="What happened, or what people need to know" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!projectId || empty) return;
          s.addSiteNote(projectId, text, photos);
          onClose();
        }}
      >
        <Field label="Note">
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} placeholder="Slab poured on level 2. Scaffold tag on the east side is out of date." className={field} />
        </Field>
        <AttachField files={photos} onChange={setPhotos} />
        <Field label="Project">
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={field}>
            {open.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <button type="submit" disabled={!projectId || empty} className={`${btnDark} w-full justify-center !py-3 disabled:opacity-50`}>
          <Icon name="check" className="h-4 w-4" /> Save note
        </button>
      </form>
    </Modal>
  );
}

const fmtAt = (at: string) => (at.slice(0, 10) === todayISO() ? at.slice(11) : `${fmtDate(at.slice(0, 10))} ${at.slice(11)}`);

/** The latest notes, newest first. Shows nothing until there is one. */
export function SiteUpdates({ notes }: { notes: SiteNote[] }) {
  const s = useStore();
  if (!notes.length) return null;
  return (
    <Card className="mb-5">
      <CardHead title="Site updates" />
      <ul className="divide-y divide-line">
        {notes.slice(0, 5).map((n) => (
          <li key={n.id} className="flex items-start gap-3 px-5 py-3">
            <div className="min-w-0 flex-1">
              {n.text && <p className="whitespace-pre-wrap break-words text-sm">{n.text}</p>}
              {!!n.files?.length && (
                <div className="mt-2">
                  <AttachmentStrip files={n.files} />
                </div>
              )}
              <p className="mt-1 text-xs text-ink-soft">
                {n.by} · {s.projects.find((p) => p.id === n.projectId)?.name} · {fmtAt(n.at)}
              </p>
            </div>
            <button type="button" aria-label="Remove note" onClick={() => confirm("Remove this note?") && s.removeSiteNote(n.id)} className="text-ink-soft hover:text-ink">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
