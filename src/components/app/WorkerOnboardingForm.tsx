"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useStore } from "@/components/app/DemoStore";
import { RoleField } from "@/components/app/RoleField";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, Pill } from "@/components/app/ui";
import { expiryOf, me, TICKET_KINDS_TO_PICK, type Ticket, type Worker } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { todayISO } from "@/lib/format";
import { classesIssuedBy, roleDef } from "@/lib/hrw";
import { JURISDICTIONS, LICENCE_CLASSES, type RoleOptions } from "@/lib/hrw-data";
import { classListText, isHrwKind } from "@/lib/hrw-worker";
import { onboardingBlockers, ticketGaps, ticketNeeds, type TicketNeed } from "@/lib/worker-onboarding";
import { minimumText } from "@/lib/worker-roles";

/** Where a high risk work licence is at: the card is issued, the application is lodged, or they are in training under supervision. */
type Held = "held" | "interim_application_lodged" | "interim_training";
type Draft = {
  number: string;
  expires: string;
  classes: string[];
  files: Attachment[];
  state: string;
  held: Held;
  assessmentDate: string;
  supervisorName: string;
  supervisorNumber: string;
};
const blank: Draft = { number: "", expires: "", classes: [], files: [], state: "", held: "held", assessmentDate: "", supervisorName: "", supervisorNumber: "" };
const toDraft = (t?: Ticket): Draft =>
  t
    ? {
        number: t.number,
        expires: t.expires ?? "",
        classes: t.classes ?? [],
        files: t.files ?? [],
        state: t.state ?? "",
        held: t.status === "interim_application_lodged" || t.status === "interim_training" ? t.status : "held",
        assessmentDate: t.assessmentDate ?? "",
        supervisorName: t.supervisor?.name ?? "",
        supervisorNumber: t.supervisor?.licenceNumber ?? "",
      }
    : blank;
const draftStatus = (d: Draft) => (d.held === "held" ? undefined : d.held);

const CATEGORIES = [...new Set(LICENCE_CLASSES.map((c) => c.category))];

/** What is still missing on one card, from what has been typed so far. */
const draftGaps = (d: Draft, need?: TicketNeed) =>
  ticketGaps(
    {
      number: d.number,
      expires: need?.whiteCard ? null : d.expires || null,
      files: d.files,
      classes: need?.licence?.classes || need?.hrw ? d.classes : undefined,
      state: d.state,
      status: need?.hrw ? draftStatus(d) : undefined,
      assessmentDate: d.assessmentDate || undefined,
      supervisor: d.supervisorName || d.supervisorNumber ? { name: d.supervisorName, licenceNumber: d.supervisorNumber } : undefined,
    },
    need,
  );

/** One class on a card, as a button that is on or off. The ones that satisfy the role are marked. */
function ClassChip({ code, name, on, needed, off, onToggle }: { code: string; name: string; on: boolean; needed?: boolean; off?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={off}
      title={off ? "This state does not issue this class" : name}
      onClick={onToggle}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        on ? "border-ink bg-ink text-bg" : needed ? "border-ink bg-surface" : "border-line bg-surface hover:bg-tint"
      } ${off ? "opacity-40" : ""}`}
    >
      <span className="font-semibold">{code}</span> <span className={on ? "opacity-80" : "text-ink-soft"}>{name}</span>
    </button>
  );
}

/** The one upload form: a card's number, its classes if it carries them, its expiry, and a photo of it. All of it is required. */
function TicketFields({
  title,
  need,
  draft,
  onChange,
  show,
}: {
  title: string;
  need?: TicketNeed;
  draft: Draft;
  onChange: (d: Draft) => void;
  show: boolean;
}) {
  const lic = need?.licence;
  const hrw = need?.hrw;
  const gaps = draftGaps(draft, need);
  const issuable = draft.state ? classesIssuedBy(draft.state) : null;
  const lapsed = !!draft.expires && expiryOf(draft.expires, 0) === "expired";
  const bad = (k: string) => show && gaps.some((g) => g.startsWith(k));
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const toggle = (code: string) =>
    set({ classes: draft.classes.includes(code) ? draft.classes.filter((x) => x !== code) : [...draft.classes, code] });
  const chip = (c: { code: string; name: string }, needed?: boolean) => (
    <ClassChip
      key={c.code}
      code={c.code}
      name={c.name}
      on={draft.classes.includes(c.code)}
      needed={needed}
      off={!!issuable && !issuable.includes(c.code)}
      onToggle={() => toggle(c.code)}
    />
  );
  const interim = !!hrw && draft.held !== "held";
  const accepted = hrw ? LICENCE_CLASSES.filter((c) => hrw.accepted.includes(c.code)) : [];
  const others = hrw ? LICENCE_CLASSES.filter((c) => !hrw.accepted.includes(c.code)) : [];
  return (
    <Card>
      <CardHead
        title={title}
        sub={
          need?.whiteCard
            ? "The general construction induction card. It does not expire."
            : hrw
              ? `${hrw.role.name} needs ${classListText(hrw.accepted)}. A higher class counts for a lower one. Licences from any Australian state or territory are accepted.`
              : lic?.minimum
                ? `${minimumText(lic)} is needed for this role.`
                : need?.card
                  ? "Add the card or verification of competency as it was issued."
                  : undefined
        }
        right={show && gaps.length === 0 && !lapsed ? <Pill tone="ok">Done</Pill> : undefined}
      />
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        {hrw && (
          <>
            <Field label="Where is the licence at?" className="sm:col-span-2">
              <Select value={draft.held} onChange={(e) => set({ held: e.target.value as Held })} className={field}>
                <option value="held">The card has been issued</option>
                <option value="interim_application_lodged">Assessment passed, application lodged, card not here yet</option>
                <option value="interim_training">In training, working under supervision</option>
              </Select>
              {draft.held === "interim_application_lodged" && (
                <span className="mt-1 block text-xs text-ink-soft">This stands in for the card for up to 60 days after the assessment. After that it lapses.</span>
              )}
              {draft.held === "interim_training" && (
                <span className="mt-1 block text-xs text-ink-soft">Supervised work only. It does not cover working alone.</span>
              )}
            </Field>
            <Field label={interim ? "State or territory applied to" : "Issued by"}>
              <Select
                value={draft.state}
                onChange={(e) => set({ state: e.target.value, classes: draft.classes.filter((c) => classesIssuedBy(e.target.value).includes(c)) })}
                className={field}
              >
                <option value="">Choose the state or territory</option>
                {JURISDICTIONS.map((j) => (
                  <option key={j.code} value={j.code}>
                    {j.code}, {j.regulator}
                  </option>
                ))}
              </Select>
              {bad("state") && <span className="mt-1 block text-xs font-semibold">Choose who issued the card.</span>}
            </Field>
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium">
                Classes <span className="font-normal text-ink-soft">tap every one printed on the card</span>
              </legend>
              <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">Needed for this role</p>
              <div className="mt-1.5 flex flex-wrap gap-2">{accepted.map((c) => chip(c, true))}</div>
              <details className="mt-3" open={draft.classes.some((c) => !hrw.accepted.includes(c))}>
                <summary className="cursor-pointer text-sm font-semibold">Other classes on the card</summary>
                {CATEGORIES.map((cat) => {
                  const inCat = others.filter((c) => c.category === cat);
                  return inCat.length ? (
                    <div key={cat} className="mt-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{cat}</p>
                      <div className="mt-1.5 flex flex-wrap gap-2">{inCat.map((c) => chip(c))}</div>
                    </div>
                  ) : null;
                })}
              </details>
              {bad("class") && (
                <p role="alert" className="mt-2 text-xs font-semibold">
                  {draft.classes.length
                    ? `That card is not enough for ${hrw.role.name}: ${classListText(hrw.accepted)} needed.`
                    : "Tap the classes on the card."}
                </p>
              )}
              <p className="mt-3 text-xs text-ink-soft">You must be 18 or older to hold a high risk work licence.</p>
            </fieldset>
          </>
        )}
        {lic?.classes && (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">
              {lic.classes.length > 3 ? "Crane class" : "Class"} <span className="font-normal text-ink-soft">tap every one on the card</span>
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {lic.classes.map((c) => (
                <ClassChip key={c.code} code={c.code} name={c.label} on={draft.classes.includes(c.code)} onToggle={() => toggle(c.code)} />
              ))}
            </div>
            {bad("class") && (
              <p role="alert" className="mt-1.5 text-xs font-semibold">
                {draft.classes.length ? `That class is below ${minimumText(lic)}.` : "Tap the class on the card."}
              </p>
            )}
          </fieldset>
        )}
        {draft.held === "interim_application_lodged" && (
          <Field label="Date of the assessment">
            <input type="date" value={draft.assessmentDate} onChange={(e) => set({ assessmentDate: e.target.value })} className={field} />
            {bad("assessment") && <span className="mt-1 block text-xs font-semibold">Enter the date on the Statement of Attainment or Notice of Assessment.</span>}
          </Field>
        )}
        {draft.held === "interim_training" && (
          <>
            <Field label="Supervisor's name">
              <input value={draft.supervisorName} onChange={(e) => set({ supervisorName: e.target.value })} className={field} />
            </Field>
            <Field label="Supervisor's licence number">
              <input value={draft.supervisorNumber} onChange={(e) => set({ supervisorNumber: e.target.value })} autoComplete="off" className={field} />
              {bad("supervisor") && <span className="mt-1 block text-xs font-semibold">Enter the supervisor&apos;s name and licence number.</span>}
            </Field>
          </>
        )}
        {!interim && (
          <Field label="Card number">
            <input value={draft.number} onChange={(e) => set({ number: e.target.value })} autoComplete="off" className={field} />
            {bad("number") && <span className="mt-1 block text-xs font-semibold">Enter the number on the card.</span>}
          </Field>
        )}
        {!need?.whiteCard && !interim && (
          <Field label="Expiry date">
            <input type="date" value={draft.expires} onChange={(e) => set({ expires: e.target.value })} className={field} />
            {bad("expiry") && <span className="mt-1 block text-xs font-semibold">Enter the expiry date.</span>}
            {lapsed && <span className="mt-1 block text-xs font-semibold">This card has expired. Enter the renewed one.</span>}
          </Field>
        )}
        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-medium">
            {draft.held === "interim_application_lodged"
              ? "Photo of the Statement of Attainment or Notice of Assessment"
              : draft.held === "interim_training"
                ? "Photo of the training record (optional)"
                : "Photo of the card"}
          </p>
          <AttachField files={draft.files} onChange={(files) => set({ files })} label="Add a photo or scan" />
          {bad("photo") && <p className="mt-1 text-xs font-semibold">A photo of the card is needed.</p>}
        </div>
      </div>
    </Card>
  );
}

/** One line under a requirement: what it needs, in plain words. */
function needText(n: TicketNeed): string {
  if (n.whiteCard) return "Everyone on site holds one. It does not expire.";
  if (n.hrw) return `${n.hrw.role.name}: class ${classListText(n.hrw.accepted)}, from any state or territory.`;
  if (n.licence?.minimum) return `${minimumText(n.licence)} for this role.`;
  if (n.licence) return "Number, expiry date and a photo.";
  return "Number, expiry date and a photo.";
}

/** The link a worker is sent. In the demo it opens in this browser only. */
function SendLink({ worker }: { worker: Worker }) {
  const [copied, setCopied] = useState(false);
  const path = `/invite/worker/${worker.id}`;
  return (
    <Card>
      <CardHead title={`Send ${worker.name.split(" ")[0]} their onboarding`} sub="They put in their own white card and licences, on their phone. Or fill it in yourself below." />
      <div className="flex flex-wrap items-center gap-2 p-5">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-tint px-3 py-2 text-xs">{path}</code>
        <button
          type="button"
          className={btnLight}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${window.location.origin}${path}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
        <Link href={path} className={btnLight}>
          Open as {worker.name.split(" ")[0]}
        </Link>
      </div>
    </Card>
  );
}

/**
 * A worker's onboarding, in three parts. First their role, which decides what is asked for. Then a card for each
 * requirement, each showing whether it is done. Then one upload form for the requirement they pick. Everything is
 * mandatory, photos included. The worker fills it in on their own profile, or an administrator enters it for them from
 * the card in front of them.
 */
export function WorkerOnboardingForm({
  workerId,
  mode,
  doneHref,
  cancelHref,
}: {
  workerId: string;
  mode: "worker" | "assisted";
  doneHref: string;
  cancelHref: string;
}) {
  const s = useStore();
  const router = useRouter();
  const w = s.workers.find((x) => x.id === workerId);
  const [role, setRole] = useState(w?.role ?? "");
  const [phone, setPhone] = useState(w?.phone ?? "");
  const [email, setEmail] = useState(w?.email ?? "");
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries((w?.tickets ?? []).map((t) => [t.kind, toDraft(t)])),
  );
  const [extraKinds, setExtraKinds] = useState<string[]>(() => (w?.tickets ?? []).map((t) => t.kind));
  const [adding, setAdding] = useState("");
  const [tried, setTried] = useState(false);
  const [tonnes, setTonnes] = useState(w?.roleOptions?.tonnes !== undefined ? String(w.roleOptions.tonnes) : "");
  const [advancedBoiler, setAdvancedBoiler] = useState(!!w?.roleOptions?.advancedBoiler);
  const [sighted, setSighted] = useState(false);
  const [step, setStep] = useState<"role" | "list">(w?.role ? "list" : "role");
  const [editing, setEditing] = useState<string | null>(null);
  const [editTried, setEditTried] = useState(false);

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;
  if (!w)
    return (
      <Card>
        <EmptyState title="This worker was not found." />
      </Card>
    );

  const def = roleDef(role);
  const opts: RoleOptions = {
    ...(def?.askTonnes && tonnes.trim() !== "" && Number.isFinite(Number(tonnes)) && Number(tonnes) >= 0 ? { tonnes: Number(tonnes) } : {}),
    ...(def?.askAdvancedBoiler && advancedBoiler ? { advancedBoiler: true } : {}),
  };
  const needs = ticketNeeds(role, opts);
  const needKinds = new Set(needs.map((n) => n.kind));
  const extras = extraKinds.filter((k) => !needKinds.has(k) && drafts[k]);
  const draftOf = (k: string) => drafts[k] ?? blank;
  const setDraft = (k: string, d: Draft) => setDrafts((x) => ({ ...x, [k]: d }));
  const needOf = (k: string) => needs.find((n) => n.kind === k);

  const first = w.name.split(" ")[0];
  const self = mode === "worker";
  // someone entering it from the card in front of them can record that they saw it; a worker's own entry is checked afterwards
  const checked = !self && sighted;
  const build = (kind: string, need?: TicketNeed): Omit<Ticket, "id"> => {
    const d = draftOf(kind);
    const checkable = !!(need?.hrw || need?.card);
    return {
      kind,
      number: d.number.trim(),
      expires: need?.whiteCard || (need?.hrw && d.held !== "held") ? null : d.expires || null,
      files: d.files,
      ...(need?.licence?.classes ? { classes: d.classes } : {}),
      ...(need?.hrw ? { classes: d.classes, state: d.state } : {}),
      ...(need?.hrw && d.held === "interim_application_lodged" ? { assessmentDate: d.assessmentDate } : {}),
      ...(need?.hrw && d.held === "interim_training" ? { supervisor: { name: d.supervisorName.trim(), licenceNumber: d.supervisorNumber.trim() } } : {}),
      ...(checkable ? { status: draftStatus(d) && need?.hrw ? draftStatus(d) : checked ? ("current" as const) : ("pending_verification" as const) } : {}),
      ...(checkable && checked && !(need?.hrw && d.held !== "held") ? { verification: { by: me.name, at: todayISO(), method: "sighted_original" as const } } : {}),
    };
  };
  const tickets = [...needs.map((n) => build(n.kind, n)), ...extras.map((k) => build(k))];
  const left = onboardingBlockers({ role, roleOptions: opts, tickets: tickets.map((t, i) => ({ ...t, id: String(i) })) });
  const addable = TICKET_KINDS_TO_PICK.filter((k) => !isHrwKind(k)).filter((k) => !needKinds.has(k) && !extras.includes(k));

  // a requirement is done when nothing is missing from what has been typed in, or the worker already holds it from before
  const doneKind = (k: string) => {
    const n = needOf(k);
    if (n && n.hrw && !drafts[k]) return !left.some((l) => l.startsWith(`${n.title}:`));
    return draftGaps(draftOf(k), n).length === 0 && !(draftOf(k).expires && expiryOf(draftOf(k).expires, 0) === "expired") && !!drafts[k];
  };

  const started = (k: string) => {
    const d = draftOf(k);
    return !!(d.number || d.expires || d.files.length || d.classes.length || d.state);
  };

  const finish = () => {
    setTried(true);
    if (left.length) return;
    if (s.completeWorkerOnboarding(w.id, { role, phone, email, tickets, roleOptions: opts })) router.push(doneHref);
  };
  const saveEdit = () => {
    if (!editing) return;
    const n = needOf(editing);
    const d = draftOf(editing);
    if (draftGaps(d, n).length || (d.expires && expiryOf(d.expires, 0) === "expired")) {
      setEditTried(true);
      return;
    }
    setEditing(null);
    setEditTried(false);
  };
  const open = (k: string) => {
    setDrafts((x) => ({ ...x, [k]: x[k] ?? blank }));
    setEditTried(false);
    setEditing(k);
  };

  /* ---- one upload form ---- */
  if (editing) {
    const n = needOf(editing);
    const isExtra = !n;
    return (
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          saveEdit();
        }}
      >
        <button type="button" onClick={() => setEditing(null)} className="text-xs font-semibold underline">
          Back to the list
        </button>
        <TicketFields title={n?.title ?? editing} need={n} draft={draftOf(editing)} onChange={(d) => setDraft(editing, d)} show={editTried} />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {isExtra && (
            <button
              type="button"
              onClick={() => {
                setExtraKinds((x) => x.filter((y) => y !== editing));
                setDrafts((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== editing)));
                setEditing(null);
              }}
              className="mr-auto text-xs font-semibold underline"
            >
              Remove this ticket
            </button>
          )}
          <button type="button" onClick={() => setEditing(null)} className={btnLight}>
            Cancel
          </button>
          <button type="submit" className={btnDark}>
            Save
          </button>
        </div>
      </form>
    );
  }

  /* ---- 1. role ---- */
  if (step === "role")
    return (
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (role.trim()) setStep("list");
        }}
      >
        {!self && !w.onboarding?.completedAt && <SendLink worker={w} />}
        <Card>
          <CardHead
            title={self ? "About you" : `About ${first}`}
            sub={self ? "Your role decides which licences are asked for." : `${first}'s role decides which licences are asked for.`}
            right={w.onboarding?.completedAt ? <Pill tone="ok">Complete</Pill> : <Pill tone="owed">Details needed</Pill>}
          />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Name">
              <input value={w.name} readOnly className={`${field} bg-tint`} />
            </Field>
            <Field label="Mobile">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" className={field} />
            </Field>
            <Field label="Email" hint="optional, for reminders" className="sm:col-span-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={field} />
            </Field>
            <Field label="Role" className="sm:col-span-2">
              <RoleField value={role} onChange={setRole} />
            </Field>
            {def?.askTonnes && (
              <Field label={def.askTonnes} className="sm:col-span-2">
                <input type="number" min="0" step="any" value={tonnes} onChange={(e) => setTonnes(e.target.value)} className={field} />
              </Field>
            )}
            {def?.askAdvancedBoiler && (
              <label className="flex items-start gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={advancedBoiler} onChange={(e) => setAdvancedBoiler(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                <span>The boiler has an economiser, superheater, reheater or more than one fuel source</span>
              </label>
            )}
            {def?.note && <p className="text-xs text-ink-soft sm:col-span-2">{def.note}</p>}
          </div>
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link href={cancelHref} className={btnLight}>
            {self ? "Not now" : "Cancel"}
          </Link>
          <button type="submit" disabled={!role.trim()} className={`${btnDark} disabled:opacity-40`}>
            Next: licences and cards
          </button>
        </div>
      </form>
    );

  /* ---- 2. what the role needs ---- */
  const rows: { kind: string; title: string; text: string; extra: boolean }[] = [
    ...needs.map((n) => ({ kind: n.kind, title: n.title, text: needText(n), extra: false })),
    ...extras.map((k) => ({ kind: k, title: k, text: "Number, expiry date and a photo.", extra: true })),
  ];
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <Card>
        <CardHead
          title={self ? "Your role" : `${first}'s role`}
          sub={role || undefined}
          right={
            <button type="button" onClick={() => setStep("role")} className="text-xs font-semibold underline">
              Change
            </button>
          }
        />
        <p className="px-5 pb-4 text-sm text-ink-soft">They will be asked for: {needs.length ? needs.map((n) => n.title.toLowerCase()).join(", ") : "a white card"}.</p>
      </Card>

      {!self && needs.some((n) => n.hrw || n.card) && (
        <Card>
          <div className="p-5">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={sighted} onChange={(e) => setSighted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
              <span>
                <span className="font-semibold">I have seen the original card.</span>{" "}
                <span className="text-ink-soft">This records you as having checked the licence and cards below. Leave it unticked and they are checked later.</span>
              </span>
            </label>
          </div>
        </Card>
      )}

      <Card>
        <CardHead title="Licences and cards" sub="Open each one to add it. Everything is needed, with a photo of the card." />
        <ul className="divide-y divide-line">
          {rows.map((r) => {
            const done = doneKind(r.kind);
            return (
              <li key={r.kind} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{r.title}</span>
                  <span className="block text-xs text-ink-soft">{r.text}</span>
                </span>
                <Pill tone={done ? "ok" : "owed"}>{done ? "Added" : started(r.kind) ? "Incomplete" : "Needed"}</Pill>
                <button type="button" onClick={() => open(r.kind)} className={btnLight}>
                  {done || started(r.kind) ? "Edit" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <CardHead title="Other tickets" sub="Optional. Working at heights, first aid and anything else you hold. Each one needs its number and a photo." />
        <div className="flex flex-wrap items-end gap-2 p-5">
          <Field label="Add a ticket" className="min-w-[14rem] flex-1">
            <Select value={adding} onChange={(e) => setAdding(e.target.value)} className={field}>
              <option value="">Choose</option>
              {addable.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
          </Field>
          <button
            type="button"
            disabled={!adding}
            onClick={() => {
              setExtraKinds((x) => [...x, adding]);
              open(adding);
              setAdding("");
            }}
            className={`${btnLight} disabled:opacity-40`}
          >
            Add
          </button>
        </div>
      </Card>

      {tried && left.length > 0 && (
        <div role="alert" className="rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
          <p>Still needed before this can be finished:</p>
          <ul className="mt-1 list-disc pl-5">
            {left.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!tried && left.length > 0 && (
          <span className="mr-auto text-xs text-ink-soft">
            {left.length} {left.length === 1 ? "thing" : "things"} still to add
          </span>
        )}
        <Link href={cancelHref} className={btnLight}>
          {self ? "Not now" : "Cancel"}
        </Link>
        <button type="submit" className={btnDark}>
          {self ? "Finish my onboarding" : `Finish onboarding for ${first}`}
        </button>
      </div>
    </form>
  );
}
