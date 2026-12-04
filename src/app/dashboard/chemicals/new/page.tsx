"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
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
import { HAZARD_CLASSES, sdsProblems } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { todayISO } from "@/lib/format";

export default function AddChemicalPage() {
  const s = useStore();
  const router = useRouter();
  const projects = s.projects.filter((p) => !p.closedAt);
  const [projectId, setProjectId] = useState(
    s.projectId && s.projectId !== "all" ? s.projectId : "",
  );
  const [name, setName] = useState("");
  const [supplier, setSupplier] = useState("");
  const [hazard, setHazard] = useState<string>(HAZARD_CLASSES[0]);
  const [quantity, setQuantity] = useState("");
  const [location, setLocation] = useState("");
  const [sdsDate, setSdsDate] = useState("");
  const [controls, setControls] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);

  const problems = [
    ...sdsProblems(files, sdsDate || null),
    ...(projectId ? [] : ["Choose a project"]),
    ...(name.trim() ? [] : ["Enter the product name"]),
    ...(supplier.trim() ? [] : ["Enter the supplier"]),
    ...(quantity.trim() ? [] : ["Enter the quantity on site"]),
    ...(location.trim() ? [] : ["Say where it is stored"]),
    ...(controls.trim() ? [] : ["Describe the controls"]),
  ];

  return (
    <>
      <Link
        href="/dashboard/chemicals"
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        Back to hazardous chemicals
      </Link>
      <PageHeading
        title="Add a hazardous chemical"
        sub="For chemicals your own business brings to site. Subcontractors' chemicals come through their site onboarding."
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (problems.length > 0) return;
          s.addChemical({
            projectId,
            name: name.trim(),
            supplier: supplier.trim(),
            hazard,
            quantity: quantity.trim(),
            location: location.trim(),
            hasSds: true,
            sdsDate,
            controls: controls.trim(),
            files,
          });
          router.push("/dashboard/chemicals");
        }}
        className="max-w-3xl space-y-6"
      >
        <Card>
          <CardHead
            title="1. Safety data sheet"
            sub="Hold point: a chemical cannot be added until its safety data sheet is attached. It must be no more than five years old."
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="mb-1 text-sm font-medium">The SDS itself</p>
              <AttachField
                files={files}
                onChange={setFiles}
                label="Attach the SDS"
                accept="image/*,.pdf"
              />
            </div>
            <Field label="SDS issue date">
              <input
                type="date"
                required
                max={todayISO()}
                value={sdsDate}
                onChange={(e) => setSdsDate(e.target.value)}
                className={field}
              />
            </Field>
          </div>
        </Card>
        <Card>
          <CardHead title="2. The chemical" />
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
              <select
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
              </select>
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
              <select
                value={hazard}
                onChange={(e) => setHazard(e.target.value)}
                className={field}
              >
                {HAZARD_CLASSES.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field label="Quantity on site">
              <input
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="4 x 20 L"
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
                to complete before you can add it:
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
            <Link href="/dashboard/chemicals" className={btnLight}>
              Cancel
            </Link>
            <button
              type="submit"
              disabled={problems.length > 0}
              className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              Add chemical
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
