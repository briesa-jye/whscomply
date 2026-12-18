"use client";

import { useState } from "react";
import { AssigneeField } from "./AssigneeField";
import { useStore, type Coll } from "./DemoStore";
import { Select } from "./Select";
import { Actions, fd, Shell } from "./forms";
import { Field, field } from "./ui";
import type { AuditArea } from "@/lib/data";

export type EditField = {
  key: string;
  label: string;
  type: "text" | "area" | "date" | "person" | "select";
  options?: string[];
  required?: boolean;
  wide?: boolean;
};

/** An Edit link that opens a form with the record's current values and saves the changes to the audit trail. */
export function EditButton({ coll, record, fields, area, what, projectId }: { coll: Coll; record: { id: string } & Record<string, unknown>; fields: EditField[]; area: AuditArea; what: string; projectId?: string }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-ink-soft underline hover:text-ink">
        Edit
      </button>
      {open && (
        <Shell title={`Edit ${what}`} onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              const g = fd(e);
              const patch: Record<string, string> = {};
              for (const f of fields) patch[f.key] = g(f.key);
              s.patch(coll, record.id, patch as never, { area, projectId: projectId ?? String(record.projectId ?? ""), act: `edited the ${what}`, to: "Edited" } as never);
              setOpen(false);
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            {fields.map((f) => {
              const v = String(record[f.key] ?? "");
              return (
                <Field key={f.key} label={f.label} className={f.wide || f.type === "area" ? "sm:col-span-2" : undefined}>
                  {f.type === "area" ? (
                    <textarea name={f.key} required={f.required} rows={4} defaultValue={v} className={field} />
                  ) : f.type === "person" ? (
                    <AssigneeField name={f.key} required={f.required} defaultValue={v} />
                  ) : f.type === "select" ? (
                    <Select name={f.key} defaultValue={v} className={field}>
                      {(f.options ?? []).map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </Select>
                  ) : (
                    <input name={f.key} type={f.type === "date" ? "date" : "text"} required={f.required} defaultValue={v} className={field} />
                  )}
                </Field>
              );
            })}
            <div className="sm:col-span-2">
              <Actions onClose={() => setOpen(false)} submit="Save changes" />
            </div>
          </form>
        </Shell>
      )}
    </>
  );
}
