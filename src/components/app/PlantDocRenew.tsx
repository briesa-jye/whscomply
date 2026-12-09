"use client";

import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { btnLight, field } from "@/components/app/ui";
import { todayISO } from "@/lib/format";
import type { Attachment } from "@/lib/files";

/**
 * Replace a plant document that has expired or is about to, with the new file and expiry date.
 * The plant keeps its place on site; the site staff check the new document.
 */
export function PlantDocRenew({
  plantId,
  docId,
  label,
}: {
  plantId: string;
  docId: string;
  label: string;
}) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [expires, setExpires] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs font-semibold underline"
      >
        Renew
      </button>
    );

  return (
    <div className="mt-2 w-full space-y-3 rounded-xl bg-tint p-4">
      <p className="text-xs font-semibold">Renew {label}</p>
      <label className="block text-xs font-medium">
        New expiry date
        <input
          type="date"
          min={todayISO()}
          value={expires}
          onChange={(e) => setExpires(e.target.value)}
          className={field}
        />
      </label>
      <AttachField files={files} onChange={setFiles} label="Attach the new document" />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!expires || files.length === 0}
          onClick={() => {
            s.renewPlantDoc(plantId, docId, expires, files);
            setOpen(false);
            setExpires("");
            setFiles([]);
          }}
          className={`${btnLight} disabled:opacity-40`}
        >
          Save renewal
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-xs font-semibold underline"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
