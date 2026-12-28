"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { Thumb } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { Modal } from "@/components/app/Modal";
import { pickPhotos, takePhoto } from "@/components/app/PhotoCapture";
import { btnDark, btnLight, Card, Chips, EmptyState, PageHeading } from "@/components/app/ui";
import { getFile, openFile } from "@/lib/files";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { collectPhotos, PHOTO_SOURCES, type PhotoItem } from "@/lib/photos";
import { searchPhotos } from "@/lib/registers";

export default function PhotosPage() {
  const s = useScope();
  const [src, setSrc] = useState<(typeof PHOTO_SOURCES)[number]>("All");
  const [viewing, setViewing] = useState<PhotoItem | null>(null);
  const [q, setQ] = useState("");

  const found = useMemo(
    () =>
      collectPhotos(
        { projects: s.projects, sitePhotos: s.sitePhotosIn, diaries: s.diariesIn, defects: s.defectsIn, incidents: s.incidentsIn, inspections: s.inspectionsIn, chemicals: s.chemicalsIn, siteNotes: s.siteNotesIn, actions: s.actionsIn, risks: s.risksIn, talks: s.talksIn, permits: s.permitsIn, drills: s.drillsIn, rfis: s.rfisIn, notices: s.noticesIn, plant: s.plantIn },
        src,
      ),
    [s.projects, s.sitePhotosIn, s.diariesIn, s.defectsIn, s.incidentsIn, s.inspectionsIn, s.chemicalsIn, s.siteNotesIn, s.actionsIn, s.risksIn, s.talksIn, s.permitsIn, s.drillsIn, s.rfisIn, s.noticesIn, s.plantIn, src],
  );

  const shown = useMemo(() => searchPhotos(found, q), [found, q]);

  return (
    <>
      <PageHeading
        title="Photos"
        sub="Take a photo on site, or see every photo from diaries, defects, incidents and inspections in one place."
        actions={
          <>
            <button type="button" onClick={takePhoto} className={`${btnDark} max-lg:min-h-12`}>
              <Icon name="camera" className="h-4 w-4" /> Take photo
            </button>
            <button type="button" onClick={pickPhotos} className={`${btnLight} max-lg:min-h-12`}>
              <Icon name="image" className="h-4 w-4" /> From library
            </button>
          </>
        }
      />
      <Card>
        <div className="border-b border-line px-4 py-3 sm:px-5">
          <label className="flex items-center gap-2.5 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4 shrink-0" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by caption, tag, level or who took it"
              aria-label="Search photos"
              className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
            {q && (
              <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-ink-soft hover:text-ink">
                <Icon name="close" className="h-4 w-4" />
              </button>
            )}
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <Chips value={src} options={[...PHOTO_SOURCES]} onChange={setSrc} label="Where the photo came from" />
          <span className="text-xs text-ink-soft">
            {shown.length} {src === "All" || src === "Site photos" ? "photo" : "file"}
            {shown.length === 1 ? "" : "s"}
          </span>
        </div>
        {shown.length === 0 && q ? (
          <EmptyState title={`No photos match "${q}".`} body="Try fewer words, or the name of a level or a tag such as Defect." />
        ) : shown.length === 0 ? (
          <EmptyState
            title="No photos yet."
            body="Tap the camera button to take one. Photos added to a diary entry, a defect, an incident or an inspection item appear here too."
            action={
              <button type="button" onClick={takePhoto} className={btnDark}>
                <Icon name="camera" className="h-4 w-4" /> Take a photo
              </button>
            }
          />
        ) : (
          <ul className="grid grid-cols-3 gap-1.5 p-2 sm:grid-cols-4 sm:gap-3 sm:p-4 lg:grid-cols-6">
            {shown.map((x) => (
              <li key={x.key}>
                <Thumb a={x.file} className="aspect-square h-auto w-full !rounded-xl" onOpen={() => setViewing(x)} />
                <p className="mt-1 hidden truncate text-xs font-semibold sm:block">{x.label}</p>
                <p className="hidden truncate text-[11px] text-ink-soft sm:block">
                  {x.tag ?? x.source} · {x.project}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {viewing && <Viewer item={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}

/** A photo at full size with what is known about it. */
function Viewer({ item, onClose }: { item: PhotoItem; onClose: () => void }) {
  const s = useScope();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let u: string | null = null;
    getFile(item.file.id)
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
  }, [item.file.id]);

  const rows: [string, string][] = [
    ["Project", item.project],
    ["From", item.sitePhotoId ? `Site photo · ${item.tag}` : item.source],
    ...(item.location ? ([["Level or area", item.location]] as [string, string][]) : []),
    ["When", item.date.includes("T") ? fmtDateTime(item.date) : item.date ? fmtDate(item.date) : "Not recorded"],
    ...(item.by ? ([["Taken by", item.by]] as [string, string][]) : []),
  ];

  return (
    <Modal title={item.label} sub={item.project} onClose={onClose}>
      <div className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-line bg-tint">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={item.label} className="mx-auto max-h-[52dvh] w-full object-contain" />
          ) : (
            <p className="py-16 text-center text-sm text-ink-soft">This photo could not be loaded. It may still be uploading from the device it was taken on.</p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-xs text-ink-soft">{k}</dt>
              <dd className="truncate font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void openFile(item.file.id, item.file.name)} className={btnLight}>
            Open full size
          </button>
          {item.sitePhotoId && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Delete this photo? It is removed from this browser.")) {
                  s.removeSitePhoto(item.sitePhotoId!);
                  onClose();
                }
              }}
              className={btnLight}
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
