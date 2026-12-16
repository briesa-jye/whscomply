"use client";

import { useState, type ReactNode } from "react";
import {
  CONTACT_ROLES,
  CONTRACT_TYPES,
  HIGH_RISK_WORK,
  PPE_ITEMS,
  PROJECT_TYPES,
  STATES,
  STATUSES,
  type Cover,
  type ProjectDraft,
  type SectionId,
} from "@/lib/projects";
import { Icon } from "../Icons";
import { Field, field, noAutofill } from "./ui";
import { Select } from "./Select";
import { PerimeterMap } from "./PerimeterMap";
import { AddressSearch } from "./AddressSearch";

/**
 * The fields of each project section, used by the new-project page and by the edit dialogs on the project page,
 * so adding a field in one place adds it in both.
 */

export type Draft = {
  d: ProjectDraft;
  set: <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => void;
};

type TxtKey = {
  [K in keyof ProjectDraft]: ProjectDraft[K] extends string ? K : never;
}[keyof ProjectDraft];

function Txt({
  d,
  set,
  k,
  label,
  hint,
  placeholder,
  type = "text",
  inputMode,
  className = "",
  required,
  site,
}: Draft & {
  k: TxtKey;
  /** part of the site's address, which the browser must not fill from the user's own */
  site?: boolean;
  label: string;
  hint?: string;
  placeholder?: string;
  type?: "text" | "date" | "tel" | "email";
  inputMode?: "numeric" | "decimal" | "tel" | "email";
  className?: string;
  required?: boolean;
}) {
  return (
    <Field label={label} hint={hint ?? (required ? "required" : undefined)} className={className}>
      <input
        type={type}
        inputMode={inputMode}
        value={d[k]}
        onChange={(e) => set(k, e.target.value as ProjectDraft[typeof k])}
        placeholder={placeholder}
        className={field}
        {...(site ? noAutofill : {})}
      />
    </Field>
  );
}

/** The street address, which fills in the suburb, state, postcode, council and lot when a suggestion is picked. */
function StreetAddress({ d, set }: Draft) {
  return (
    <Field label="Street address" hint="required. Start typing to search" className="sm:col-span-2">
      <AddressSearch
        value={d.address}
        placeholder="22 Pine Court"
        onType={(v) => set("address", v)}
        onPick={(f) => {
          (["address", "suburb", "postcode", "council", "lot"] as const).forEach((k) => set(k, f[k]));
          if (STATES.includes(f.state)) set("state", f.state);
          if (!d.name.trim()) set("name", [f.address, f.suburb].filter(Boolean).join(", "));
        }}
      />
    </Field>
  );
}

function Area({ d, set, k, label, hint, placeholder, rows = 3, className = "sm:col-span-2" }: Draft & { k: TxtKey; label: string; hint?: string; placeholder?: string; rows?: number; className?: string }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea value={d[k]} onChange={(e) => set(k, e.target.value as ProjectDraft[typeof k])} rows={rows} placeholder={placeholder} className={field} />
    </Field>
  );
}

function Pick({ d, set, k, label, options, empty, className = "" }: Draft & { k: TxtKey; label: string; options: string[]; empty?: string; className?: string }) {
  return (
    <Field label={label} className={className}>
      <Select value={d[k]} onChange={(e) => set(k, e.target.value as ProjectDraft[typeof k])} className={field}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </Select>
    </Field>
  );
}

function Tick({ label, checked, onChange, note }: { label: string; checked: boolean; onChange: (v: boolean) => void; note?: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
      <span>
        {label}
        {note && <span className="block text-xs text-ink-soft">{note}</span>}
      </span>
    </label>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-semibold">{title}</legend>
      {hint && <p className="mb-2 text-xs text-ink-soft">{hint}</p>}
      <div className="mt-2">{children}</div>
    </fieldset>
  );
}

function Checks({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <Tick key={o} label={o} checked={value.includes(o)} onChange={(on) => onChange(on ? [...value, o] : value.filter((x) => x !== o))} />
      ))}
    </div>
  );
}

function CoverFields({ d, set, k, label }: Draft & { k: "publicLiability" | "contractWorks" | "workersComp"; label: string }) {
  const c: Cover = d[k];
  const up = (patch: Partial<Cover>) => set(k, { ...c, ...patch });
  return (
    <div className="rounded-xl border border-line p-4 sm:col-span-2">
      <p className="mb-3 text-sm font-semibold">{label}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Insurer">
          <input value={c.insurer} onChange={(e) => up({ insurer: e.target.value })} className={field} />
        </Field>
        <Field label="Policy number">
          <input value={c.policy} onChange={(e) => up({ policy: e.target.value })} className={field} />
        </Field>
        <Field label="Expires">
          <input type="date" value={c.expires} onChange={(e) => up({ expires: e.target.value })} className={field} />
        </Field>
      </div>
    </div>
  );
}

/** A list of short text items you can add to and remove from: levels and areas, induction topics. */
function ListEditor({ items, onChange, label, placeholder }: { items: string[]; onChange: (v: string[]) => void; label: string; placeholder: string }) {
  const [text, setText] = useState("");
  const add = () => {
    const t = text.trim();
    if (t && !items.includes(t)) onChange([...items, t]);
    setText("");
  };
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-1.5">
        {items.map((l) => (
          <li key={l} className="inline-flex max-w-full items-center gap-1 rounded-full bg-tint px-2.5 py-1 text-xs font-medium">
            <span className="truncate">{l}</span>
            <button type="button" aria-label={`Remove ${l}`} onClick={() => onChange(items.filter((x) => x !== l))} className="text-ink-soft hover:text-ink">
              <Icon name="close" className="h-3 w-3" />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="text-xs text-ink-soft">Nothing added yet.</li>}
      </ul>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          aria-label={label}
          placeholder={placeholder}
          className={`${field} !mt-0`}
        />
        <button type="button" onClick={add} className="shrink-0 rounded-full border border-line px-4 text-sm font-semibold hover:bg-tint">
          Add
        </button>
      </div>
    </div>
  );
}

function Contacts({ d, set }: Draft) {
  const list = d.contacts;
  const up = (id: string, patch: Partial<(typeof list)[number]>) => set("contacts", list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  return (
    <div className="space-y-3">
      {list.length === 0 && <p className="text-xs text-ink-soft">No design or approval contacts yet. Add the certifier, architect and engineer so anyone on the team can find them.</p>}
      {list.map((c) => (
        <div key={c.id} className="rounded-xl border border-line p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role">
              <Select value={c.role} onChange={(e) => up(c.id, { role: e.target.value })} className={field}>
                {CONTACT_ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <Field label="Name">
              <input value={c.name} onChange={(e) => up(c.id, { name: e.target.value })} className={field} />
            </Field>
            <Field label="Company">
              <input value={c.company} onChange={(e) => up(c.id, { company: e.target.value })} className={field} />
            </Field>
            <Field label="Phone">
              <input value={c.phone} inputMode="tel" onChange={(e) => up(c.id, { phone: e.target.value })} className={field} />
            </Field>
            <Field label="Email" className="sm:col-span-2">
              <input value={c.email} inputMode="email" onChange={(e) => up(c.id, { email: e.target.value })} className={field} />
            </Field>
          </div>
          <button type="button" onClick={() => set("contacts", list.filter((x) => x.id !== c.id))} className="mt-2 text-xs font-semibold underline">
            Remove this contact
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => set("contacts", [...list, { id: `c-${Math.random().toString(36).slice(2, 8)}`, role: "Certifier (PCA)", name: "", company: "", phone: "", email: "" }])}
        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-tint"
      >
        <Icon name="plus" className="h-4 w-4" /> Add a contact
      </button>
    </div>
  );
}

/** The fields for one section. */
export function SectionFields({ id, d, set }: { id: SectionId } & Draft) {
  const b = { d, set };
  switch (id) {
    case "basics":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Txt {...b} k="name" label="Project name" required placeholder="22 Pine Court, Newtown" className="sm:col-span-2" />
          <Txt {...b} k="number" label="Job or project number" placeholder="J-2041" />
          <Pick {...b} k="type" label="Project type" options={PROJECT_TYPES} empty="Choose the type" />
          <StreetAddress {...b} />
          <Txt {...b} k="suburb" label="Suburb" required site />
          <div className="grid grid-cols-2 gap-3">
            <Pick {...b} k="state" label="State" options={STATES} />
            <Txt {...b} k="postcode" label="Postcode" required inputMode="numeric" site />
          </div>
          <Txt {...b} k="council" label="Local council" hint="decides the levy area and working hours" placeholder="Shellharbour City Council" site />
          <Txt {...b} k="lot" label="Lot and plan" placeholder="Lot 12 DP 123456" />
          <Pick {...b} k="contractType" label="Contract type" options={CONTRACT_TYPES} empty="Choose the contract type" />
          <Txt {...b} k="contractValue" label="Contract value" hint="$, optional" inputMode="decimal" />
          <Txt {...b} k="storeys" label="Storeys" inputMode="numeric" />
          <Txt {...b} k="floorArea" label="Floor area" hint="m²" inputMode="decimal" />
          <Area {...b} k="scope" label="Scope of work" placeholder="Demolish the existing dwelling and build a two-storey brick veneer house with a pool." rows={4} />
        </div>
      );
    case "team":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Txt {...b} k="client" label="Client" required placeholder="Harlow Developments" />
          <Txt {...b} k="clientContact" label="Client contact" />
          <Txt {...b} k="clientPhone" label="Client phone" type="tel" inputMode="tel" />
          <Txt {...b} k="clientEmail" label="Client email" type="email" inputMode="email" />
          <Txt {...b} k="manager" label="Site manager" required />
          <Txt {...b} k="supervisor" label="Site supervisor or foreman" />
          <Txt {...b} k="safetyOfficer" label="Safety officer or WHS representative" className="sm:col-span-2" />
          <Group title="Certifier, design team and other contacts" hint="Anyone the team may need to call about this job.">
            <Contacts {...b} />
          </Group>
        </div>
      );
    case "programme":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Status">
            <Select value={d.status} onChange={(e) => set("status", e.target.value as ProjectDraft["status"])} className={field}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Txt {...b} k="stage" label="Current stage" placeholder="Excavation" />
          <Txt {...b} k="start" label="Start date" type="date" required />
          <Txt {...b} k="plannedEnd" label="Planned completion" type="date" />
          <Txt {...b} k="practicalCompletion" label="Practical completion reached" hint="fill in when it happens" type="date" />
          <Txt {...b} k="workingHours" label="Approved working hours" placeholder="7am to 5pm Mon to Fri, 8am to 1pm Sat" className="sm:col-span-2" />
        </div>
      );
    case "approvals":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Txt {...b} k="daNumber" label="Development consent (DA) number" />
          <Txt {...b} k="ccNumber" label="Construction certificate (CC) number" />
          <Txt {...b} k="builderLicence" label="Builder licence number" />
          <Txt {...b} k="certifier" label="Principal certifier" placeholder="Name and company" />
          <Txt {...b} k="homeWarranty" label="Home warranty insurance certificate" hint="if required" />
          <Txt {...b} k="safeWorkRef" label="Regulator notification reference" hint="for example SafeWork, where required" />
          <div className="sm:col-span-2">
            <Tick label="A WHS management plan has been prepared for this project" checked={d.whsPlan} onChange={(v) => set("whsPlan", v)} note="Needed for construction projects over $250,000." />
          </div>
          {d.whsPlan && <Txt {...b} k="whsPlanDate" label="WHS management plan date" type="date" />}
          <CoverFields {...b} k="publicLiability" label="Public liability insurance" />
          <CoverFields {...b} k="contractWorks" label="Contract works insurance" />
          <CoverFields {...b} k="workersComp" label="Workers compensation insurance" />
        </div>
      );
    case "site":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Group title="Site boundary" hint="Outline the site so people can check in and out from their phone. The map follows the address above.">
            <PerimeterMap value={d.perimeter} onChange={(v) => set("perimeter", v)} address={d.address.trim() ? [d.address, d.address.toLowerCase().includes(d.suburb.trim().toLowerCase() || "~") ? "" : d.suburb, d.state, d.postcode].filter(Boolean).join(" ") : ""} />
          </Group>
          <Txt {...b} k="assembly" label="Emergency assembly point" placeholder="Front boundary by the letterbox" />
          <Txt {...b} k="emergencyContact" label="Emergency contact on site" placeholder="Name and mobile" />
          <Txt {...b} k="hospital" label="Nearest hospital" />
          <Txt {...b} k="hospitalPhone" label="Hospital phone" type="tel" inputMode="tel" />
          <Txt {...b} k="wardens" label="Fire and emergency wardens" />
          <Txt {...b} k="firstAiders" label="First aid officers" />
          <Txt {...b} k="sitePhone" label="Site phone" type="tel" inputMode="tel" />
          <Txt {...b} k="dbydRef" label="Dial Before You Dig reference" />
          <Txt {...b} k="dbydDate" label="Dial Before You Dig date" type="date" />
          <Area {...b} k="siteAccess" label="Site access, parking and deliveries" placeholder="Gate on the left of the driveway. Deliveries before 3pm. No parking on the nature strip." />
          <Area {...b} k="hazards" label="Known site hazards" placeholder="Overhead power lines on the north boundary. Possible asbestos in the garage roof." />
          <div className="sm:col-span-2">
            <Tick label="No hazards are known for this site" checked={d.noKnownHazards} onChange={(v) => set("noKnownHazards", v)} />
          </div>
          <Area {...b} k="neighbours" label="Neighbours and sensitive receivers" placeholder="Child care centre next door. Elderly resident at no. 24." />
          <Group title="Levels and areas" hint="Used to say where things are on SWMS, inspections and incidents.">
            <ListEditor items={d.locations} onChange={(v) => set("locations", v)} label="Add a level or area" placeholder="Level 1, Rear yard, Plant room" />
          </Group>
        </div>
      );
    case "safety":
      return (
        <div className="grid gap-5 sm:grid-cols-2">
          <Group title="High-risk construction work on this project" hint="Each of these needs a safe work method statement before work starts.">
            <Checks options={HIGH_RISK_WORK} value={d.highRisk} onChange={(v) => set("highRisk", v)} />
            <div className="mt-3">
              <Tick label="No high-risk construction work is planned" checked={d.noHighRisk} onChange={(v) => set("noHighRisk", v)} />
            </div>
          </Group>
          <Group title="PPE required on site">
            <Checks options={PPE_ITEMS} value={d.ppe} onChange={(v) => set("ppe", v)} />
          </Group>
          <Area {...b} k="siteRules" label="Site rules" placeholder="Sign on at the gate. No work after 5pm. No smoking on site. Keep the walkway clear." rows={4} />
          <Group title="Site induction topics" hint="What every worker is shown and acknowledges at the gate.">
            <ListEditor items={d.inductionTopics} onChange={(v) => set("inductionTopics", v)} label="Add an induction topic" placeholder="Where the first aid kit is kept" />
          </Group>
          <Group title="Environmental controls">
            <div className="grid gap-2">
              <Tick label="A waste management plan is in place" checked={d.wasteMgmt} onChange={(v) => set("wasteMgmt", v)} note="Record loads in Environment and waste." />
              <Tick label="Sediment and erosion controls are installed" checked={d.sedimentControls} onChange={(v) => set("sedimentControls", v)} />
            </div>
          </Group>
          <Txt {...b} k="noiseLimits" label="Noise and dust limits" placeholder="Council limit 75 dB(A), water carts for dust" className="sm:col-span-2" />
          <Area {...b} k="envNotes" label="Other environmental notes" placeholder="Trees to be protected at the front boundary. Heritage item on the site." />
          <Area {...b} k="notes" label="Other notes" />
        </div>
      );
  }
}
