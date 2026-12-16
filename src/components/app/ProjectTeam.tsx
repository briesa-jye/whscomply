"use client";

import { useState, type FormEvent } from "react";
import { CopyInvite } from "./CopyInvite";
import { useStore } from "./DemoStore";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { Avatar, btnDark, btnLight, Card, CardHead, EmptyState, field, Field, Pill } from "./ui";
import { ROLES, type Project, type Role } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { invitable, staffNotOn, staffOn } from "@/lib/invites";
import { isAdmin, myRole } from "@/lib/roles";
import { subCapReason } from "@/lib/usage";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
const EMAIL = /^\S+@\S+\.\S+$/;

/** Who is on a project: the builder's own staff, and the subcontractors invited to it. */
export function ProjectTeam({ project: p, readOnly }: { project: Project; readOnly: boolean }) {
  const s = useStore();
  const [adding, setAdding] = useState<"staff" | "sub" | null>(null);
  const admin = isAdmin(myRole(s.members));
  const staff = staffOn(s.members, p.id);
  const others = staffNotOn(s.members, p.id);
  const on = s.subs.filter((x) => x.projects.includes(p.id));
  const waiting = s.invites.filter((i) => i.projectId === p.id && i.status === "Pending");
  const can = invitable(s.subs, s.invites, p.id);

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <Card>
        <CardHead
          title="Staff"
          sub={admin ? "Assign your own people to this project" : "Only Owners and Admins can change who is assigned"}
          right={
            admin &&
            !readOnly && (
              <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => setAdding("staff")}>
                Invite new staff
              </button>
            )
          }
        />
        {admin && !readOnly && others.length > 0 && (
          <div className="border-b border-line px-5 py-3">
            <Select aria-label="Assign a staff member" className={field} value="" onChange={(e) => e.target.value && s.assignMember(e.target.value, p.id, true)}>
              <option value="">Assign someone from your team…</option>
              {others.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.role}
                </option>
              ))}
            </Select>
          </div>
        )}
        {staff.length ? (
          <ul className="divide-y divide-line">
            {staff.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar initials={initials(m.name)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{m.name}</span>
                  <span className="block truncate text-xs text-ink-soft">
                    {m.role} · {m.email}
                  </span>
                </span>
                {m.status === "Invited" && <Pill tone="owed">Invited</Pill>}
                {admin && !readOnly && (
                  <button type="button" className="text-xs font-semibold underline" onClick={() => s.assignMember(m.id, p.id, false)}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No staff assigned yet" body={`${p.manager} is the site manager.`} />
        )}
      </Card>

      <Card>
        <CardHead
          title="Subcontractors"
          sub="Invited businesses see this project in their own portal"
          right={
            !readOnly && (
              <button type="button" className={`${btnDark} !px-3 !py-1.5 text-xs`} onClick={() => setAdding("sub")}>
                Invite subcontractor
              </button>
            )
          }
        />
        {on.length + waiting.length ? (
          <ul className="divide-y divide-line">
            {waiting.map((i) => {
              const sub = s.subs.find((x) => x.id === i.subId);
              return (
                <li key={i.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{sub?.name}</span>
                      <span className="block truncate text-xs text-ink-soft">
                        {sub?.email || sub?.contact} · invited {fmtDate(i.date)}
                      </span>
                    </span>
                    <Pill tone="owed">Waiting</Pill>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <CopyInvite id={i.id} />
                    <button type="button" className="text-xs font-semibold underline" onClick={() => s.cancelInvite(i.id)}>
                      Cancel invite
                    </button>
                  </div>
                </li>
              );
            })}
            {on.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{x.name}</span>
                  <span className="block truncate text-xs text-ink-soft">{[x.trade, x.contact].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Pill tone="ok">On the project</Pill>
                  {!readOnly && (
                    <button
                      type="button"
                      className="text-xs font-semibold underline"
                      onClick={() => {
                        if (window.confirm(`Remove ${x.name} from ${p.name}? Their crew leave the project. Signed records are kept.`)) s.removeSubFromProject(x.id, p.id);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No subcontractors yet" body="Invite one and the project appears in their portal when they accept." />
        )}
      </Card>

      {adding === "staff" && <InviteStaff project={p} onClose={() => setAdding(null)} />}
      {adding === "sub" && <InviteSub project={p} existing={can} onClose={() => setAdding(null)} />}
    </div>
  );
}

function InviteStaff({ project, onClose }: { project: Project; onClose: () => void }) {
  const s = useStore();
  const [d, setD] = useState({ name: "", email: "", role: "Site manager" as Role });
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!d.name.trim()) return setError("Enter their name.");
    if (!EMAIL.test(d.email.trim())) return setError("Enter a valid email address.");
    const existing = s.members.find((m) => m.email.toLowerCase() === d.email.trim().toLowerCase());
    if (existing) s.assignMember(existing.id, project.id, true);
    else s.inviteMember({ name: d.name.trim(), email: d.email.trim(), role: d.role, projects: [project.id] });
    onClose();
  }

  return (
    <Modal title="Invite new staff" sub={project.name} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-3">
        <Field label="Name">
          <input className={field} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input type="email" className={field} value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
        </Field>
        <Field label="Role">
          <Select className={field} value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as Role })}>
            {ROLES.filter((r) => r !== "Owner").map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btnLight} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnDark}>
            Invite and assign
          </button>
        </div>
      </form>
    </Modal>
  );
}

function InviteSub({ project, existing, onClose }: { project: Project; existing: ReturnType<typeof invitable>; onClose: () => void }) {
  const s = useStore();
  const [pick, setPick] = useState("");
  const [d, setD] = useState({ name: "", trade: "", contact: "", email: "", phone: "" });
  const [error, setError] = useState("");
  const fresh = !pick;

  function submit(e: FormEvent) {
    e.preventDefault();
    if (pick) {
      const full = subCapReason(s, [project.id], pick);
      if (full) return setError(full);
      s.inviteSub(pick, project.id);
      return onClose();
    }
    if (!d.name.trim()) return setError("Enter the business name, or choose one from your list.");
    if (!EMAIL.test(d.email.trim())) return setError("Enter their email address. They sign in with it.");
    // one business per email: invite the one already on your list rather than adding it twice
    const known = s.subs.find((x) => x.email?.toLowerCase() === d.email.trim().toLowerCase());
    const full = subCapReason(s, [project.id], known?.id);
    if (full) return setError(full);
    if (known) s.inviteSub(known.id, project.id);
    else s.addSub({ name: d.name.trim(), trade: d.trade.trim(), contact: d.contact.trim(), phone: d.phone.trim(), email: d.email.trim(), projects: [project.id] });
    onClose();
  }

  return (
    <Modal title="Invite a subcontractor" sub={project.name} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-3">
        {existing.length > 0 && (
          <Field label="From your list">
            <Select className={field} value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="">A new subcontractor</option>
              {existing.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {fresh && (
          <>
            <Field label="Business name">
              <input className={field} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            </Field>
            <Field label="Email">
              <input type="email" className={field} value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Contact person" hint="optional">
                <input className={field} value={d.contact} onChange={(e) => setD({ ...d, contact: e.target.value })} />
              </Field>
              <Field label="Trade" hint="optional">
                <input className={field} value={d.trade} onChange={(e) => setD({ ...d, trade: e.target.value })} />
              </Field>
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <p className="text-xs text-ink-soft">After inviting, copy their link and send it to them. This demo does not send email.</p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className={btnLight} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={btnDark}>
            Invite to project
          </button>
        </div>
      </form>
    </Modal>
  );
}
