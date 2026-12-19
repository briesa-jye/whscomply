"use client";

import { Select } from "@/components/app/Select";
import { MultiSelect } from "@/components/app/MultiSelect";
import { useActionClose } from "@/components/app/ActionClose";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  field,
  Pill,
} from "@/components/app/ui";
import {
  daysUntil,
  me,
  type Action,
  type ControlLevel,
  type Incident,
  type RiskLevel,
} from "@/lib/data";
import { fmtDate, nowLocal, todayISO } from "@/lib/format";
import {
  BODY_PARTS,
  CAUSE_FACTORS,
  CONTROL_LEVELS,
  depthOf,
  INCIDENT_KINDS,
  kindOf,
  natureList,
  needsInsurer,
  AFFECTED,
  NOTICE_METHODS,
  NOTIFIABLE_GROUPS,
  NOTIFIABLE_TESTS,
  onlyWeakControls,
  OUTCOMES,
  outcomeIsNotifiable,
  regulatorFor,
} from "@/lib/incidents";

/**
 * The cards on an incident page. Each saves as you leave a field, and every one is read-only once
 * the incident is closed. They take the incident and whether it is closed, and read the rest from
 * the store.
 */

const LEVELS: RiskLevel[] = ["Low", "Medium", "High", "Extreme"];
const label = "block text-sm font-medium";
const small = "text-xs text-ink-soft";

export function Box({
  id,
  title,
  sub,
  right,
  children,
}: {
  id?: string;
  title: string;
  sub?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24">
      <Card>
        <CardHead title={title} sub={sub} right={right} />
        {children}
      </Card>
    </div>
  );
}

/** A text box that saves when you leave it. */
function Saves({
  text,
  value,
  onSave,
  disabled,
  rows = 3,
  placeholder,
  type = "text",
}: {
  text: string;
  value: string;
  onSave: (v: string) => void;
  disabled?: boolean;
  rows?: number;
  placeholder?: string;
  type?: "text" | "number";
}) {
  const common = {
    defaultValue: value,
    disabled,
    placeholder,
    "aria-label": text,
    onBlur: (e: { target: { value: string } }) =>
      e.target.value !== value && onSave(e.target.value),
    className: field,
  };
  return type === "number" ? (
    <input key={value} {...common} type="number" min={0} />
  ) : rows > 1 ? (
    <textarea key={value} {...common} rows={rows} />
  ) : (
    <input key={value} {...common} />
  );
}

function Tick({
  checked,
  onChange,
  disabled,
  title,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  title: string;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        disabled={disabled}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 accent-[var(--ink)]"
      />
      <span>
        <span className="font-medium">{title}</span>
        {hint && <span className={`block ${small}`}>{hint}</span>}
      </span>
    </label>
  );
}

/* ---------- plant ---------- */

/**
 * The plant register item a plant or equipment incident involved. Linking it puts the incident on
 * the plant's own record, and an open incident can take the plant out of service from here.
 */
function PlantLink({
  x,
  closed,
  up,
}: {
  x: Incident;
  closed: boolean;
  up: (patch: Partial<Incident>) => void;
}) {
  const s = useStore();
  const onProject = s.plant.filter((p) => p.projectId === x.projectId);
  const linked = s.plant.find((p) => p.id === x.plantId);
  const value = x.plantId ?? (x.plantName ? "other" : "");
  return (
    <div className="rounded-xl border border-line p-4">
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-soft">
        Plant or equipment
      </p>
      <div className="grid gap-3">
        <label className={label}>
          Which one
          <Select
            value={value}
            disabled={closed}
            onChange={(e) =>
              e.target.value === "other"
                ? up({ plantId: undefined, plantName: x.plantName ?? "" })
                : up({ plantId: e.target.value, plantName: undefined })
            }
            className={field}
          >
            <option value="" disabled>
              Choose from the plant register
            </option>
            {onProject.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {p.serial}
              </option>
            ))}
            <option value="other">Not on the plant register</option>
          </Select>
        </label>
        {value === "other" && (
          <label className={label}>
            Name or describe it
            <Saves
              text="Plant name"
              value={x.plantName ?? ""}
              rows={1}
              disabled={closed}
              onSave={(v) => up({ plantName: v })}
            />
          </label>
        )}
      </div>
      {linked && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <Link
            href={`/dashboard/plant/${linked.id}`}
            className="font-semibold underline"
          >
            {linked.name}
          </Link>
          <Pill
            tone={
              linked.status === "Out of service"
                ? "solid"
                : linked.status === "Off site"
                  ? "neutral"
                  : "ok"
            }
          >
            {linked.status}
          </Pill>
          {linked.status === "In service" && !closed && (
            <button
              type="button"
              onClick={() =>
                s.setPlantStatus(
                  linked.id,
                  "Out of service",
                  `Incident: ${x.title}. Tagged out until it is checked.`,
                )
              }
              className={`${btnLight} !px-3 !py-1.5 text-xs`}
            >
              Take it out of service
            </button>
          )}
          {linked.status === "Out of service" && (
            <span className={small}>
              {linked.defect || "It stays out of service until it is returned."}
            </span>
          )}
        </div>
      )}
      {!linked && value === "other" && (
        <p className={`mt-2 ${small}`}>
          Not on the plant register, so no plant record shows this incident.
        </p>
      )}
    </div>
  );
}

/* ---------- what happened ---------- */

export function DetailsCard({ x, closed }: { x: Incident; closed: boolean }) {
  const s = useStore();
  const k = kindOf(x.type);
  const up = (patch: Partial<Incident>) => s.updateIncident(x.id, patch);
  const inj = x.injured ?? {
    name: "",
    employer: "",
    role: "",
    bodyPart: "",
    nature: "",
  };
  const setInj = (p: Partial<typeof inj>) => up({ injured: { ...inj, ...p } });

  return (
    <Box id="report" title="What happened">
      <div className="space-y-5 px-5 py-4 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Type of incident
            <Select
              value={x.type}
              disabled={closed}
              onChange={(e) => up({ type: e.target.value as Incident["type"] })}
              className={field}
            >
              {INCIDENT_KINDS.map((o) => (
                <option key={o.type}>{o.type}</option>
              ))}
            </Select>
            <span className={`mt-1 block font-normal ${small}`}>
              {k.blurb} Change it if it turns out to be something else.
            </span>
          </label>
          <label className={label}>
            What actually happened
            <Select
              value={x.severity}
              disabled={closed}
              onChange={(e) => up({ severity: e.target.value as RiskLevel })}
              className={field}
            >
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
          </label>
        </div>

        <p>{x.description}</p>

        <div>
          <span className={label}>What was done straight away</span>
          <Saves
            text="What was done straight away"
            value={x.immediate ?? ""}
            disabled={closed}
            rows={2}
            placeholder="First aid given, area made safe or barricaded"
            onSave={(v) => up({ immediate: v })}
          />
        </div>

        {k.affected === "plant" && <PlantLink x={x} closed={closed} up={up} />}

        {k.affected && (
          <div>
            <span className={label}>
              {AFFECTED[k.affected].ask.replace(/\?$/, "")}
            </span>
            <Saves
              text="What was affected"
              value={x.affected ?? ""}
              disabled={closed}
              rows={2}
              onSave={(v) => up({ affected: v })}
            />
          </div>
        )}

        {k.people && (
          <div className="rounded-xl border border-line p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-soft">
              {x.type === "Illness" ? "Who is unwell" : "Who was hurt"}
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={label}>
                Name
                <Saves
                  text="Name"
                  value={inj.name}
                  rows={1}
                  disabled={closed}
                  onSave={(v) => setInj({ name: v })}
                />
              </label>
              <label className={label}>
                Employer
                <Saves
                  text="Employer"
                  value={inj.employer}
                  rows={1}
                  disabled={closed}
                  onSave={(v) => setInj({ employer: v })}
                />
              </label>
              <label className={label}>
                Role
                <Saves
                  text="Role"
                  value={inj.role}
                  rows={1}
                  disabled={closed}
                  onSave={(v) => setInj({ role: v })}
                />
              </label>
              <label className={label}>
                {x.type === "Illness" ? "Affects" : "Where on the body"}
                <Select
                  value={inj.bodyPart}
                  disabled={closed}
                  onChange={(e) => setInj({ bodyPart: e.target.value })}
                  className={field}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {BODY_PARTS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </Select>
              </label>
              <label className={label}>
                {x.type === "Illness" ? "Kind of illness" : "Kind of injury"}
                <Select
                  value={inj.nature}
                  disabled={closed}
                  onChange={(e) => setInj({ nature: e.target.value })}
                  className={field}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {natureList(x.type).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </Select>
              </label>
              {k.outcome &&
                (x.outcome === "Lost time" || x.outcome === "Inpatient") && (
                <label className={label}>
                  Working days lost
                  <Saves
                    text="Working days lost"
                    type="number"
                    value={String(x.daysLost ?? "")}
                    rows={1}
                    disabled={closed}
                    onSave={(v) =>
                      up({ daysLost: Math.max(0, Number(v) || 0) })
                    }
                  />
                </label>
              )}
            </div>
            {k.outcome && (
              <div className="mt-4">
                <label className={label}>
                  How is the injury classified?
                  <Select
                    value={x.outcome ?? ""}
                    disabled={closed}
                    onChange={(e) =>
                      up({ outcome: e.target.value as Incident["outcome"] })
                    }
                    className={field}
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {OUTCOMES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </label>
                {x.outcome && (
                  <p className={`mt-1 ${small}`}>
                    {OUTCOMES.find((o) => o.value === x.outcome)?.note}
                    {outcomeIsNotifiable(x.outcome) &&
                      " It is notifiable to the regulator."}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {x.people && (
          <p>
            <span className="font-semibold">
              Others who saw it or were nearby:{" "}
            </span>
            <span className="text-ink-soft">{x.people}</span>
          </p>
        )}

        <div>
          <span className={label}>Photos and files</span>
          <div className="mt-1.5">
            <AttachField
              files={x.files ?? []}
              onChange={(files) => up({ files })}
              disabled={closed}
              label="Add photos"
            />
          </div>
        </div>
      </div>
    </Box>
  );
}

/* ---------- notification ---------- */

export function NotifyCard({ x, closed }: { x: Incident; closed: boolean }) {
  const s = useStore();
  const up = (patch: Partial<Incident>) => s.updateIncident(x.id, patch);
  const regulator = regulatorFor(s.iso.profile.state);
  const basis = x.basis ?? [];
  const ticked = basis.length > 0;
  const flip = (id: string) =>
    up({
      basis: basis.includes(id)
        ? basis.filter((b) => b !== id)
        : [...basis, id],
    });

  const [n, setN] = useState(() => ({
    date: x.notice?.date ?? todayISO(),
    time: x.notice?.time ?? nowLocal().slice(11),
    method: x.notice?.method ?? "Phone",
    reference: x.notice?.reference ?? "",
    by: x.notice?.by ?? me.name,
    written: x.notice?.written ?? false,
  }));
  const [ins, setIns] = useState(() => ({
    date: x.insurer?.date ?? todayISO(),
    claim: x.insurer?.claim ?? "",
    by: x.insurer?.by ?? me.name,
  }));
  const noticeOk =
    !!n.reference.trim() && !!n.by.trim() && !!n.date && !!n.time;
  const insurerOk = !!ins.date && !!ins.by.trim();

  return (
    <Box
      id="notify"
      title="Notification"
      sub={`The regulator (${regulator}), the insurer and the site`}
      right={
        x.notifiable === true ? (
          <Pill tone="solid">Notifiable</Pill>
        ) : x.notifiable === false ? (
          <Pill tone="ok">Not notifiable</Pill>
        ) : (
          <Pill tone="owed">Not assessed</Pill>
        )
      }
    >
      <div className="space-y-6 px-5 py-4">
        <fieldset disabled={closed}>
          <legend className="text-sm font-medium">
            Is this a notifiable incident?
          </legend>
          <p className={`mt-0.5 ${small}`}>
            Tick anything that applies, then decide. These tests follow the
            model WHS Act.{" "}
            {s.iso.profile.state === "VIC"
              ? "Victoria's list is worded differently, so check WorkSafe Victoria's guidance."
              : `Check ${regulator}'s guidance if you are unsure.`}{" "}
            WHSCOMPLY cannot decide this for you.
          </p>
          <details className="mt-3" open={x.notifiable === null || ticked}>
            <summary className="cursor-pointer text-xs font-semibold underline">
              The notifiable tests{ticked ? ` (${basis.length} ticked)` : ""}
            </summary>
            <div className="mt-3 space-y-4">
              {NOTIFIABLE_GROUPS.map((g) => (
                <div key={g}>
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-ink-soft">
                    {g}
                  </p>
                  {g === "Dangerous incident" && (
                    <p className={`mb-1.5 ${small}`}>
                      Only when it exposed a worker or anyone else to a serious
                      risk from an immediate or imminent exposure to one of
                      these.
                    </p>
                  )}
                  <ul className="space-y-1.5">
                    {NOTIFIABLE_TESTS.filter((t) => t.group === g).map((t) => (
                      <li key={t.id}>
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                          <input
                            type="checkbox"
                            checked={basis.includes(t.id)}
                            onChange={() => flip(t.id)}
                            className="mt-1 accent-[var(--ink)]"
                          />
                          {t.text}
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>
          <div className="mt-4 inline-flex rounded-full bg-tint p-0.5">
            {[
              { v: false, l: "Not notifiable" },
              { v: true, l: "Notifiable" },
            ].map((o) => (
              <button
                key={o.l}
                type="button"
                disabled={closed}
                aria-pressed={x.notifiable === o.v}
                onClick={() => up({ notifiable: o.v })}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold disabled:cursor-not-allowed ${
                  x.notifiable === o.v
                    ? o.v
                      ? "bg-accent text-ink"
                      : "bg-ink text-bg"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                {o.l}
              </button>
            ))}
          </div>
          {ticked && x.notifiable !== true && (
            <p className="mt-2 text-xs font-semibold">
              {x.notifiable === false
                ? "A test is ticked but you have marked this not notifiable. Check again."
                : "A test is ticked, so this is probably notifiable."}
            </p>
          )}
        </fieldset>

        {x.notifiable === true && (
          <div className="space-y-4 rounded-xl border border-accent/50 bg-accent/[0.06] p-4">
            <div>
              <p className="text-sm font-semibold">
                Notify {regulator} straight away
              </p>
              <p className={`mt-0.5 ${small}`}>
                Do it by the quickest means, usually by phone, and write down
                the reference number you are given. Keep the record for at least
                five years.
              </p>
            </div>
            <fieldset disabled={closed} className="grid gap-3 sm:grid-cols-3">
              <label className={label}>
                Date
                <input
                  type="date"
                  value={n.date}
                  onChange={(e) => setN({ ...n, date: e.target.value })}
                  className={field}
                />
              </label>
              <label className={label}>
                Time
                <input
                  type="time"
                  value={n.time}
                  onChange={(e) => setN({ ...n, time: e.target.value })}
                  className={field}
                />
              </label>
              <label className={label}>
                How
                <Select
                  value={n.method}
                  onChange={(e) => setN({ ...n, method: e.target.value })}
                  className={field}
                >
                  {NOTICE_METHODS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </Select>
              </label>
              <label className={`${label} sm:col-span-2`}>
                Reference number
                <input
                  value={n.reference}
                  onChange={(e) => setN({ ...n, reference: e.target.value })}
                  className={field}
                />
              </label>
              <label className={label}>
                Notified by
                <input
                  value={n.by}
                  onChange={(e) => setN({ ...n, by: e.target.value })}
                  className={field}
                />
              </label>
              <div className="sm:col-span-3">
                <Tick
                  checked={n.written}
                  onChange={(v) => setN({ ...n, written: v })}
                  title="Written notice sent"
                  hint="The regulator may ask for a written notice after the call, often within 48 hours."
                />
              </div>
            </fieldset>
            {!closed && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!noticeOk}
                  onClick={() =>
                    up({
                      notice: {
                        ...n,
                        reference: n.reference.trim(),
                        by: n.by.trim(),
                      },
                    })
                  }
                  className={`${btnDark} !px-4 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {x.notice ? "Update the record" : "Record the notification"}
                </button>
                {x.notice && <Pill tone="ok">Recorded</Pill>}
              </div>
            )}
            <Tick
              checked={x.preserved === true}
              disabled={closed}
              onChange={(v) => up({ preserved: v })}
              title="The site is being left undisturbed"
              hint="Do not disturb it, except to help someone, remove a body or make it safe, until the regulator says it can be released."
            />
          </div>
        )}

        {needsInsurer(x) && (
          <div className="space-y-3 rounded-xl border border-line p-4">
            <div>
              <p className="text-sm font-semibold">
                Workers compensation insurer
              </p>
              <p className={`mt-0.5 ${small}`}>
                The injured person&apos;s employer tells its insurer. Do it
                promptly: insurers set short time limits, so check yours.
              </p>
            </div>
            <fieldset disabled={closed} className="grid gap-3 sm:grid-cols-3">
              <label className={label}>
                Date told
                <input
                  type="date"
                  value={ins.date}
                  onChange={(e) => setIns({ ...ins, date: e.target.value })}
                  className={field}
                />
              </label>
              <label className={label}>
                Claim number
                <input
                  value={ins.claim}
                  onChange={(e) => setIns({ ...ins, claim: e.target.value })}
                  className={field}
                />
              </label>
              <label className={label}>
                Told by
                <input
                  value={ins.by}
                  onChange={(e) => setIns({ ...ins, by: e.target.value })}
                  className={field}
                />
              </label>
            </fieldset>
            {!closed && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!insurerOk}
                  onClick={() =>
                    up({
                      insurer: {
                        ...ins,
                        by: ins.by.trim(),
                        claim: ins.claim.trim(),
                      },
                    })
                  }
                  className={`${btnLight} !px-4 !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  {x.insurer ? "Update the record" : "Record it"}
                </button>
                {x.insurer && <Pill tone="ok">Recorded</Pill>}
              </div>
            )}
          </div>
        )}
      </div>
    </Box>
  );
}

/* ---------- environmental incidents ---------- */

const ENV_STATUSES = [
  "Not assessed",
  "Considered, not required",
  "Notified",
] as const;

/** Whether the pollution-incident notification duty was considered. A record of a person's decision, not advice. */
export function EnvironmentCard({
  x,
  closed,
}: {
  x: Incident;
  closed: boolean;
}) {
  const s = useStore();
  const rec = x.envNotification;
  const status = rec?.status ?? "Not assessed";
  return (
    <Box
      id="environment"
      title={`Environmental incident${x.envKind ? `: ${x.envKind}` : ""}`}
      sub="Pollution notification"
      right={
        status === "Not assessed" ? (
          <Pill tone="owed">Not assessed</Pill>
        ) : (
          <Pill tone="ok">{status}</Pill>
        )
      }
    >
      <div className="space-y-3 px-5 py-4 text-sm">
        <p className="text-ink-soft">
          The Protection of the Environment Operations Act has notification
          duties for pollution incidents that cause or threaten material harm.
          This is a prompt, not advice: check the EPA guidance or ask an
          adviser whether it applies, then record what was decided.
        </p>
        <label className="block max-w-sm text-sm font-medium">
          Notification
          <Select
            disabled={closed}
            value={status}
            onChange={(e) =>
              s.updateIncident(x.id, {
                envNotification: {
                  status: e.target.value as (typeof ENV_STATUSES)[number],
                  by: me.name,
                  at: todayISO(),
                  note: rec?.note ?? "",
                },
              })
            }
            className={field}
          >
            {ENV_STATUSES.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
        </label>
        {rec && rec.status !== "Not assessed" && (
          <p className="text-xs text-ink-soft">
            Recorded by {rec.by} on {fmtDate(rec.at)}.
          </p>
        )}
      </div>
    </Box>
  );
}

/* ---------- investigation ---------- */

export function InvestigateCard({
  x,
  closed,
}: {
  x: Incident;
  closed: boolean;
}) {
  const s = useStore();
  const up = (patch: Partial<Incident>) => s.updateIncident(x.id, patch);
  const depth = depthOf(x);
  const [who, setWho] = useState("");
  const [said, setSaid] = useState("");
  const list = x.witnesses ?? [];
  const causes = x.causes ?? [];

  return (
    <Box
      id="investigate"
      title="Investigation"
      sub={`${depth} investigation`}
      right={<Pill tone={depth === "Full" ? "solid" : "neutral"}>{depth}</Pill>}
    >
      <div className="space-y-6 px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Investigator
            {depth === "Full" && (
              <span className="ml-1 font-normal text-ink-soft">(required)</span>
            )}
            <Saves
              text="Investigator"
              value={x.investigator ?? ""}
              rows={1}
              disabled={closed}
              placeholder="Who is leading the investigation"
              onSave={(v) => up({ investigator: v.trim() })}
            />
          </label>
          <label className={label}>
            What it could have been at worst
            <Select
              value={x.potential ?? ""}
              disabled={closed}
              onChange={(e) => up({ potential: e.target.value as RiskLevel })}
              className={field}
            >
              <option value="" disabled>
                Choose
              </option>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </Select>
            <span className={`mt-1 block font-normal ${small}`}>
              A High or Extreme potential means a full investigation, however
              small the outcome was.
            </span>
          </label>
        </div>

        <div>
          <p className="text-sm font-medium">Witness statements</p>
          {list.length === 0 ? (
            <p className={`mt-1 ${small}`}>None taken yet.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {list.map((w) => (
                <li
                  key={w.id}
                  className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{w.name}</span>
                    <span className="block text-ink-soft">{w.statement}</span>
                  </span>
                  {!closed && (
                    <button
                      type="button"
                      aria-label={`Remove the statement from ${w.name}`}
                      onClick={() =>
                        up({ witnesses: list.filter((y) => y.id !== w.id) })
                      }
                      className="rounded-full p-1 text-ink-soft hover:bg-tint hover:text-ink"
                    >
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!closed && (
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <input
                value={who}
                onChange={(e) => setWho(e.target.value)}
                aria-label="Witness name"
                placeholder="Name"
                className={`${field} !mt-0`}
              />
              <input
                value={said}
                onChange={(e) => setSaid(e.target.value)}
                aria-label="What they saw"
                placeholder="What they saw, in their words"
                className={`${field} !mt-0`}
              />
              <button
                type="button"
                disabled={!who.trim() || !said.trim()}
                onClick={() => {
                  up({
                    witnesses: [
                      ...list,
                      {
                        id: `wi-${Math.random().toString(36).slice(2, 8)}`,
                        name: who.trim(),
                        statement: said.trim(),
                      },
                    ],
                    noWitnesses: false,
                  });
                  setWho("");
                  setSaid("");
                }}
                className={`${btnLight} justify-center !py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40`}
              >
                <Icon name="plus" className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          )}
          {list.length === 0 && (
            <div className="mt-3">
              <Tick
                checked={x.noWitnesses === true}
                disabled={closed}
                onChange={(v) => up({ noWitnesses: v })}
                title="No one saw it happen"
              />
            </div>
          )}
        </div>

        <div>
          <label className={label}>
            Cause: what allowed this to happen?
            <Saves
              text="Cause"
              value={x.cause}
              disabled={closed}
              rows={3}
              placeholder="Look past the person to the task, plant, planning and supervision."
              onSave={(v) => up({ cause: v })}
            />
          </label>
          <fieldset className="mt-3">
            <legend className="text-sm font-medium">Cause factors</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {CAUSE_FACTORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={closed}
                  aria-pressed={causes.includes(c)}
                  onClick={() =>
                    up({
                      causes: causes.includes(c)
                        ? causes.filter((y) => y !== c)
                        : [...causes, c],
                    })
                  }
                  className={`rounded-full px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed sm:px-3 sm:py-1 ${
                    causes.includes(c)
                      ? "bg-ink text-bg"
                      : "bg-tint text-ink-soft hover:text-ink"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
    </Box>
  );
}

/* ---------- corrective actions ---------- */

export function ActionsCard({
  related,
  closed,
  onAdd,
}: {
  related: Action[];
  closed: boolean;
  onAdd: () => void;
}) {
  const s = useStore();
  const close = useActionClose();
  const open = related.filter((a) => a.status === "Open").length;
  return (
    <Box
      id="actions"
      title="Corrective actions"
      sub={`${related.length - open} of ${related.length} done`}
      right={
        !closed && (
          <button
            type="button"
            onClick={onAdd}
            className={`${btnLight} !px-3 !py-1.5 text-xs`}
          >
            <Icon name="plus" className="h-3.5 w-3.5" /> Add
          </button>
        )
      }
    >
      {related.length === 0 ? (
        <EmptyState
          title="No actions yet."
          body="Add what will stop it happening again."
        />
      ) : (
        <ul>
          {related.map((a) => {
            const d = daysUntil(a.due);
            return (
              <li
                key={a.id}
                className="flex items-center gap-3 border-t border-line px-5 py-3 first:border-t-0"
              >
                <button
                  type="button"
                  aria-label={
                    a.status === "Done" ? "Reopen action" : "Mark action done"
                  }
                  onClick={() => close.request(a)}
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${a.status === "Done" ? "border-ink bg-ink text-bg" : "border-ink-soft/50"}`}
                >
                  {a.status === "Done" && (
                    <Icon name="check" className="h-3 w-3" />
                  )}
                </button>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-sm ${a.status === "Done" ? "text-ink-soft line-through" : "font-semibold"}`}
                  >
                    {a.title}
                  </span>
                  <span className="block text-xs text-ink-soft">
                    {a.owner}
                    {a.control && ` · ${a.control}`}
                  </span>
                  {!a.control && (
                    <Select
                      aria-label={`How strong is the fix: ${a.title}`}
                      value=""
                      onChange={(e) =>
                        s.updateAction(a.id, {
                          control: e.target.value as ControlLevel,
                        })
                      }
                      className="mt-1 rounded-md border border-line bg-bg px-2 py-1 text-xs"
                    >
                      <option value="" disabled>
                        Set how strong the fix is
                      </option>
                      {CONTROL_LEVELS.map((c) => (
                        <option key={c.value}>{c.value}</option>
                      ))}
                    </Select>
                  )}
                </span>
                {a.status === "Open" && (
                  <Pill tone={d < 0 ? "owed" : "neutral"}>
                    {d < 0 ? `Overdue ${-d}d` : fmtDate(a.due)}
                  </Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {onlyWeakControls(related) && (
        <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
          Every fix so far is a rule or protective equipment. Can the hazard be
          removed, swapped for something safer, or kept away from people?
        </p>
      )}
      {close.blocked && <p role="alert" className="border-t border-line px-5 py-3 text-xs font-semibold">{close.blocked}</p>}
      {close.dialog}
    </Box>
  );
}

/* ---------- close-out review ---------- */

export function ReviewCard({
  x,
  closed,
  ready,
}: {
  x: Incident;
  closed: boolean;
  /** the incident has reached the corrective actions step */
  ready: boolean;
}) {
  const s = useStore();
  const depth = depthOf(x);
  const r = x.review ?? {
    note: "",
    shared: false,
    riskReviewed: false,
    by: me.name,
  };
  const save = (p: Partial<typeof r>) =>
    s.updateIncident(x.id, { review: { ...r, ...p, by: r.by || me.name } });
  const off = closed || !ready;
  return (
    <Box
      id="review"
      title="Close-out review"
      sub={
        ready
          ? "What was found and what changed"
          : "Opens when the incident reaches Corrective actions"
      }
    >
      <div className="space-y-4 px-5 py-4">
        <label className={label}>
          Close-out note
          <Saves
            text="Close-out note"
            value={r.note}
            disabled={off}
            rows={3}
            placeholder="What was found, what has changed on site, and how you will know it worked."
            onSave={(v) => save({ note: v })}
          />
        </label>
        <Tick
          checked={r.shared}
          disabled={off}
          onChange={(v) => save({ shared: v })}
          title="Workers have been told what happened and what changed"
          hint="Raise it at a toolbox talk or the next pre-start. Workers have a right to be consulted."
        />
        <Tick
          checked={r.riskReviewed}
          disabled={off}
          onChange={(v) => save({ riskReviewed: v })}
          title="The risk register and SWMS have been checked against it"
          hint={
            depth === "Brief"
              ? "Optional for a short investigation."
              : "Update them if the controls were not enough."
          }
        />
        {r.riskReviewed && (
          <div className="grid gap-4 sm:grid-cols-2">
            <MultiSelect
              label="Risks checked"
              noun="risk"
              placeholder="Choose from the register"
              options={s.risks.filter((k) => k.projectId === x.projectId).map((k) => ({ id: k.id, label: k.hazard }))}
              value={r.riskIds ?? []}
              onChange={(ids) => !off && save({ riskIds: ids })}
            />
            <MultiSelect
              label="SWMS checked"
              noun="SWMS"
              placeholder="Choose the SWMS"
              options={s.swms.filter((k) => k.projectId === x.projectId && k.status !== "Superseded").map((k) => ({ id: k.id, label: k.title }))}
              value={r.swmsIds ?? []}
              onChange={(ids) => !off && save({ swmsIds: ids })}
            />
          </div>
        )}
      </div>
    </Box>
  );
}

/* ---------- timeline ---------- */

export function TimelineCard({ x }: { x: Incident }) {
  const rows: { when: string; text: string }[] = [
    { when: x.date, text: `Happened at ${x.time}` },
  ];
  const at = x.stepAt ?? {};
  for (const [st, d] of Object.entries(at))
    if (d)
      rows.push({
        when: d,
        text: st === "Reported" ? "Reported" : `Moved to ${st}`,
      });
  if (x.notice)
    rows.push({
      when: x.notice.date,
      text: `Regulator notified by ${x.notice.method.toLowerCase()}, ref ${x.notice.reference}`,
    });
  if (x.insurer) rows.push({ when: x.insurer.date, text: "Insurer told" });
  rows.sort((a, b) => a.when.localeCompare(b.when));
  return (
    <Box title="Timeline">
      <ol className="px-5 py-3">
        {rows.map((r, i) => (
          <li
            key={i}
            className="flex gap-3 border-b border-line py-2.5 text-sm last:border-0"
          >
            <span className="w-20 shrink-0 font-mono text-[11px] text-ink-soft">
              {fmtDate(r.when)}
            </span>
            <span>{r.text}</span>
          </li>
        ))}
      </ol>
    </Box>
  );
}
