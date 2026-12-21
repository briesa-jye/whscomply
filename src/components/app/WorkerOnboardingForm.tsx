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

type Draft = { number: string; expires: string; classes: string[]; files: Attachment[]; state: string };
const blank: Draft = { number: "", expires: "", classes: [], files: [], state: "" };
const toDraft = (t?: Ticket): Draft =>
  t ? { number: t.number, expires: t.expires ?? "", classes: t.classes ?? [], files: t.files ?? [], state: t.state ?? "" } : blank;

const CATEGORIES = [...new Set(LICENCE_CLASSES.map((c) => c.category))];

/** One card: its number, its classes if it carries them, its expiry, and a photo of it. All of it is required. */
function TicketFields({
  title,
  need,
  draft,
  onChange,
  show,
  onRemove,
}: {
  title: string;
  need?: TicketNeed;
  draft: Draft;
  onChange: (d: Draft) => void;
  show: boolean;
  onRemove?: () => void;
}) {
  const lic = need?.licence;
  const hrw = need?.hrw;
  const gaps = ticketGaps(
    { number: draft.number, expires: draft.expires || null, files: draft.files, classes: lic?.classes || hrw ? draft.classes : undefined, state: draft.state },
    need,
  );
  const issuable = draft.state ? classesIssuedBy(draft.state) : null;
  const lapsed = !!draft.expires && expiryOf(draft.expires, 0) === "expired";
  const bad = (k: string) => show && gaps.some((g) => g.startsWith(k));
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  return (
    <Card>
      <CardHead
        title={title}
        sub={
          need?.whiteCard
            ? "The general construction induction card. It does not expire."
            : hrw
              ? `${hrw.role.name} needs ${classListText(hrw.accepted)}. A higher class counts for a lower one. Licences from any Australian state or territory are accepted. You must be 18 or older to hold one.`
              : lic?.minimum
                ? `${minimumText(lic)} is needed for this role.`
                : undefined
        }
        right={
          onRemove ? (
            <button type="button" onClick={onRemove} className="text-xs font-semibold underline">
              Remove
            </button>
          ) : show && gaps.length === 0 && !lapsed ? (
            <Pill tone="ok">Done</Pill>
          ) : undefined
        }
      />
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        {hrw && (
          <>
            <Field label="Issued by">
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
                Classes <span className="font-normal text-ink-soft">tick every one on the card</span>
              </legend>
              {CATEGORIES.map((cat) => (
                <div key={cat} className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{cat}</p>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {LICENCE_CLASSES.filter((c) => c.category === cat).map((c) => {
                      const off = !!issuable && !issuable.includes(c.code);
                      return (
                        <label key={c.code} title={off ? `${draft.state} does not issue this class` : undefined} className={`flex items-start gap-2 rounded-xl border border-line px-3 py-2 text-sm ${off ? "opacity-40" : ""}`}>
                          <input
                            type="checkbox"
                            disabled={off}
                            checked={draft.classes.includes(c.code)}
                            onChange={(e) => set({ classes: e.target.checked ? [...draft.classes, c.code] : draft.classes.filter((x) => x !== c.code) })}
                            className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                          />
                          <span>
                            <span className="font-semibold">{c.code}</span> <span className="text-ink-soft">{c.name}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
              {bad("class") && (
                <p role="alert" className="mt-1.5 text-xs font-semibold">
                  {draft.classes.length ? `That card is not enough for ${hrw.role.name}: ${classListText(hrw.accepted)} needed.` : "Tick the classes on the card."}
                </p>
              )}
            </fieldset>
          </>
        )}
        {lic?.classes && (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">
              {lic.classes.length > 3 ? "Crane class" : "Class"} <span className="font-normal text-ink-soft">tick every one on the card</span>
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {lic.classes.map((c) => (
                <label key={c.code} className="flex items-start gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.classes.includes(c.code)}
                    onChange={(e) =>
                      set({ classes: e.target.checked ? [...draft.classes, c.code] : draft.classes.filter((x) => x !== c.code) })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    <span className="font-semibold">{c.code}</span> <span className="text-ink-soft">{c.label}</span>
                  </span>
                </label>
              ))}
            </div>
            {bad("class") && (
              <p role="alert" className="mt-1.5 text-xs font-semibold">
                {draft.classes.length ? `That class is below ${minimumText(lic)}.` : "Tick the class on the card."}
              </p>
            )}
          </fieldset>
        )}
        <Field label="Card number">
          <input value={draft.number} onChange={(e) => set({ number: e.target.value })} autoComplete="off" className={field} />
          {bad("number") && <span className="mt-1 block text-xs font-semibold">Enter the number on the card.</span>}
        </Field>
        {!need?.whiteCard && (
          <Field label="Expiry date">
            <input type="date" value={draft.expires} onChange={(e) => set({ expires: e.target.value })} className={field} />
            {bad("expiry") && <span className="mt-1 block text-xs font-semibold">Enter the expiry date.</span>}
            {lapsed && <span className="mt-1 block text-xs font-semibold">This card has expired. Enter the renewed one.</span>}
          </Field>
        )}
        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-medium">Photo of the card</p>
          <AttachField files={draft.files} onChange={(files) => set({ files })} label="Add a photo or scan" />
          {bad("photo") && <p className="mt-1 text-xs font-semibold">A photo of the card is needed.</p>}
        </div>
      </div>
    </Card>
  );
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
 * A worker's onboarding: their role, the white card (everyone), and the licences the role needs, each with its
 * class where the card has one. Everything is mandatory, photos included. The worker fills it in on their own
 * profile, or an administrator enters it for them from the card in front of them.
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
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries((w?.tickets ?? []).map((t) => [t.kind, toDraft(t)])),
  );
  const [extraKinds, setExtraKinds] = useState<string[]>(() => (w?.tickets ?? []).map((t) => t.kind));
  const [adding, setAdding] = useState("");
  const [tried, setTried] = useState(false);
  const [tonnes, setTonnes] = useState(w?.roleOptions?.tonnes !== undefined ? String(w.roleOptions.tonnes) : "");
  const [advancedBoiler, setAdvancedBoiler] = useState(!!w?.roleOptions?.advancedBoiler);
  const [sighted, setSighted] = useState(false);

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

  const self = mode === "worker";
  // someone entering it from the card in front of them can record that they saw it; a worker's own entry is checked afterwards
  const checked = !self && sighted;
  const build = (kind: string, need?: TicketNeed): Omit<Ticket, "id"> => {
    const d = draftOf(kind);
    const checkable = !!(need?.hrw || need?.card);
    return {
      kind,
      number: d.number.trim(),
      expires: need?.whiteCard ? null : d.expires || null,
      files: d.files,
      ...(need?.licence?.classes ? { classes: d.classes } : {}),
      ...(need?.hrw ? { classes: d.classes, state: d.state } : {}),
      ...(checkable ? { status: checked ? ("current" as const) : ("pending_verification" as const) } : {}),
      ...(checkable && checked ? { verification: { by: me.name, at: todayISO(), method: "sighted_original" as const } } : {}),
    };
  };
  const tickets = [...needs.map((n) => build(n.kind, n)), ...extras.map((k) => build(k))];
  const left = onboardingBlockers({ role, roleOptions: opts, tickets: tickets.map((t, i) => ({ ...t, id: String(i) })) });
  const addable = TICKET_KINDS_TO_PICK.filter((k) => !isHrwKind(k)).filter((k) => !needKinds.has(k) && !extras.includes(k));
  const first = w.name.split(" ")[0];

  const finish = () => {
    setTried(true);
    if (left.length) return;
    if (s.completeWorkerOnboarding(w.id, { role, phone, tickets, roleOptions: opts })) router.push(doneHref);
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        finish();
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

      {needs.map((n) => (
        <TicketFields key={n.kind} title={n.title} need={n} draft={draftOf(n.kind)} onChange={(d) => setDraft(n.kind, d)} show={tried} />
      ))}

      {extras.map((k) => (
        <TicketFields
          key={k}
          title={k}
          draft={draftOf(k)}
          onChange={(d) => setDraft(k, d)}
          show={tried}
          onRemove={() => setExtraKinds((x) => x.filter((y) => y !== k))}
        />
      ))}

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
              setDrafts((x) => ({ ...x, [adding]: x[adding] ?? blank }));
              setExtraKinds((x) => [...x, adding]);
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
