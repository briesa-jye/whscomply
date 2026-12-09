"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DgEntry, dgFromRead } from "@/components/app/DgEntry";
import { parseQuantity } from "@/lib/schedule11";
import { SdsEntry } from "@/components/app/SdsEntry";
import { useStore } from "@/components/app/DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  Field,
  field,
  PageHeading,
} from "@/components/app/ui";
import {
  dgProblems,
  emptyDg,
  HAZARD_CLASSES,
  sdsProblems,
  type Chemical,
  type DgInfo,
} from "@/lib/data";
import type { Attachment } from "@/lib/files";

/**
 * Putting a chemical forward for the register. With `existing` it corrects a declined one and
 * puts it forward again.
 */
export function ChemicalForm({ existing }: { existing?: Chemical }) {
  const s = useStore();
  const router = useRouter();
  const projects = s.projects.filter((p) => !p.closedAt);
  const [projectId, setProjectId] = useState(
    existing?.projectId ??
      (s.projectId && s.projectId !== "all" ? s.projectId : ""),
  );
  const [name, setName] = useState(existing?.name ?? "");
  const [supplier, setSupplier] = useState(existing?.supplier ?? "");
  const [hazard, setHazard] = useState<string>(
    existing?.hazard ?? HAZARD_CLASSES[0],
  );
  const [quantity, setQuantity] = useState(existing?.quantity ?? "");
  const [location, setLocation] = useState(existing?.location ?? "");
  const [sdsDate, setSdsDate] = useState(existing?.sdsDate ?? "");
  const [sdsExpiry, setSdsExpiry] = useState(existing?.sdsExpiry ?? "");
  const [controls, setControls] = useState(existing?.controls ?? "");
  const [files, setFiles] = useState<Attachment[]>(existing?.files ?? []);
  const [dg, setDg] = useState<DgInfo>(existing?.dg ?? emptyDg());
  const home = existing
    ? `/dashboard/chemicals/onboarding/item/${existing.id}`
    : "/dashboard/chemicals";

  const problems = [
    ...sdsProblems(files, sdsDate || null, sdsExpiry || null),
    ...(projectId ? [] : ["Choose a project"]),
    ...(name.trim() ? [] : ["Enter the product name"]),
    ...(supplier.trim() ? [] : ["Enter the supplier"]),
    ...(parseQuantity(quantity) !== null
      ? []
      : ["Enter the quantity on site with a unit, like 4 x 20 L or 200 kg"]),
    ...(location.trim() ? [] : ["Say where it is stored"]),
    ...dgProblems(dg),
    ...(controls.trim() ? [] : ["Describe the controls"]),
  ];

  return (
    <>
      <Link
        href={home}
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        {existing ? "Back to the submission" : "Back to hazardous chemicals"}
      </Link>
      <PageHeading
        title={existing ? `Correct ${existing.name}` : "Add a hazardous chemical"}
        sub="For chemicals your own business brings to site. It goes to chemical onboarding to have its SDS verified and be approved, then it is placed on the register. Subcontractors' chemicals come through their site onboarding."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (problems.length > 0) return;
          const payload = {
            projectId,
            name: name.trim(),
            supplier: supplier.trim(),
            hazard,
            quantity: quantity.trim(),
            location: location.trim(),
            hasSds: true,
            sdsDate,
            sdsExpiry: sdsExpiry || null,
            dg: { ...dg, unNumber: dg.dg ? dg.unNumber.trim() : "" },
            controls: controls.trim(),
            files,
          };
          if (existing) {
            s.resubmitChemical(existing.id, payload);
            router.push(home);
          } else {
            router.push(
              `/dashboard/chemicals/onboarding/item/${s.addChemical(payload)}`,
            );
          }
        }}
        className="max-w-3xl space-y-6"
      >
        <Card>
          <CardHead
            title="1. Safety data sheet"
            sub="Hold point: a chemical cannot be added until its safety data sheet is attached. It counts as current for five years from its issue date."
          />
          <div className="p-5">
            <SdsEntry
              files={files}
              onFiles={setFiles}
              date={sdsDate}
              onDate={setSdsDate}
              stated={sdsExpiry}
              onStated={setSdsExpiry}
              onRead={(r) => {
                setName((p) => p || r.name);
                setSupplier((p) => p || r.supplier);
                if (r.hazard) setHazard(r.hazard);
                setDg((p) => dgFromRead(r, p));
              }}
            />
          </div>
        </Card>
        <Card>
          <CardHead
            title="2. GHS and dangerous goods"
            sub="From the SDS. GHS says how it is hazardous. The ADG says whether it is also a dangerous good for storage and transport."
          />
          <div className="p-5">
            <DgEntry value={dg} onChange={setDg} />
          </div>
        </Card>
        <Card>
          <CardHead title="3. The chemical" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Product name" className="sm:col-span-2">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={field}
              />
            </Field>
            <Field label="Project">
              <Select
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={field}
              >
                <option value="" disabled>
                  Choose a project
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Supplier">
              <input
                required
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className={field}
              />
            </Field>
            <Field label="Hazard class">
              <Select
                value={hazard}
                onChange={(e) => setHazard(e.target.value)}
                className={field}
              >
                {HAZARD_CLASSES.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </Select>
            </Field>
            <Field label="Quantity on site">
              <input
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="4 x 20 L or 200 kg"
                className={field}
              />
            </Field>
            <Field label="Stored at" className="sm:col-span-2">
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={field}
              />
            </Field>
            <Field label="Controls" className="sm:col-span-2">
              <textarea
                required
                rows={3}
                value={controls}
                onChange={(e) => setControls(e.target.value)}
                className={field}
              />
            </Field>
          </div>
        </Card>
        <div className="space-y-3">
          {problems.length > 0 && (
            <div className="rounded-xl bg-accent/15 px-4 py-3 text-sm">
              <p className="font-semibold">
                {problems.length} thing{problems.length === 1 ? "" : "s"} still
                to complete before you can put it forward:
              </p>
              <ul className="mt-1 list-inside list-disc text-xs">
                {problems.slice(0, 8).map((x) => (
                  <li key={x}>{x}</li>
                ))}
                {problems.length > 8 && <li>and {problems.length - 8} more</li>}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Link href={home} className={btnLight}>
              Cancel
            </Link>
            <button
              type="submit"
              disabled={problems.length > 0}
              className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              {existing ? "Put forward again" : "Put forward for approval"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
