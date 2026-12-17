"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { Modal } from "@/components/app/Modal";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Field, field } from "@/components/app/ui";
import { ROLES, type Member, type Role } from "@/lib/data";
import { isAdmin, myRole } from "@/lib/roles";

const PICKABLE = ROLES.filter((r) => r !== "Owner");

function StatusPill({ m }: { m: Member }) {
  const invited = m.status === "Invited";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${invited ? "bg-accent/15" : "bg-ink/[0.06]"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${invited ? "bg-accent" : "bg-ink"}`} />
      {invited ? "Invited" : "Active"}
    </span>
  );
}

function UserDialog({ member, onClose }: { member?: Member; onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [role, setRole] = useState<Role>(member?.role ?? "Site manager");
  const [error, setError] = useState("");
  const owner = member?.role === "Owner";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter their name.");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address.");
    if (member) s.updateMember(member.id, { name: name.trim(), email: email.trim(), role });
    else s.inviteMember({ name: name.trim(), email: email.trim(), role });
    onClose();
  };

  return (
    <Modal title={member ? "Edit user" : "Add user"} sub={member ? member.email : "They show as Invited until they sign in"} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-3">
        <Field label="Full name">
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email">
          <input type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Role" hint={owner ? "The Owner's role cannot be changed." : "Inspectors get a free, read-only account."}>
          {owner ? (
            <input className={field} value="Owner" disabled />
          ) : (
            <Select className={field} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              {PICKABLE.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          )}
        </Field>
        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {member && !owner ? (
            <button
              type="button"
              className="text-sm font-semibold text-red-600 underline"
              onClick={() => {
                if (window.confirm(`Remove ${member.name}?`)) {
                  s.removeMember(member.id);
                  onClose();
                }
              }}
            >
              Remove user
            </button>
          ) : (
            <span />
          )}
          <span className="flex gap-2">
            <button type="button" className={btnLight} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={btnDark}>
              {member ? "Save" : "Send invite"}
            </button>
          </span>
        </div>
      </form>
    </Modal>
  );
}

export function UsersSection() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<"new" | string | null>(null);
  const manage = isAdmin(myRole(s.members));
  const list = s.members.filter((m) => `${m.name} ${m.email} ${m.role}`.toLowerCase().includes(q.trim().toLowerCase()));
  const editing = open && open !== "new" ? s.members.find((m) => m.id === open) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="text-sm text-ink-soft">
          <span className="font-semibold text-ink">
            {s.members.length} {s.members.length === 1 ? "person" : "people"}
          </span>{" "}
          can sign in. Inspectors are free and never charged.
        </p>
        {manage && (
          <button type="button" onClick={() => setOpen("new")} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Add user
          </button>
        )}
      </div>

      <label className="flex max-w-xl items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
        <Icon name="search" className="h-4 w-4 shrink-0" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Start typing to search"
          aria-label="Search users"
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-soft"
        />
      </label>

      <div className="overflow-hidden rounded-2xl border border-line border-t-4 border-t-ink bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-4 font-medium uppercase tracking-wide sm:pl-5">
                Name
              </th>
              <th scope="col" className="px-4 py-4 font-medium uppercase tracking-wide max-md:hidden">
                Email
              </th>
              <th scope="col" className="px-4 py-4 font-medium uppercase tracking-wide max-lg:hidden">
                Last active
              </th>
              <th scope="col" className="px-4 py-4 font-medium uppercase tracking-wide">
                Status
              </th>
              <th scope="col" className="w-14">
                <span className="sr-only">Edit</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.id} className="border-b border-line">
                <td className="px-4 py-4 sm:pl-5">
                  <span className="block font-semibold">{m.name}</span>
                  <span className="block break-all text-xs text-ink-soft md:hidden">{m.email}</span>
                  <span className="mt-1.5 inline-block rounded-md bg-tint px-2 py-0.5 text-xs font-medium">{m.role}</span>
                </td>
                <td className="break-all px-4 py-4 max-md:hidden">{m.email}</td>
                <td className="whitespace-nowrap px-4 py-4 text-ink-soft max-lg:hidden">{m.status === "Invited" ? "Not yet" : m.lastActive}</td>
                <td className="px-4 py-4">
                  <StatusPill m={m} />
                </td>
                <td className="pr-2 text-right">
                  {manage && (
                    <button
                      type="button"
                      aria-label={`Edit ${m.name}`}
                      onClick={() => setOpen(m.id)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint"
                    >
                      <Icon name="pencil" className="h-5 w-5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && <p className="px-5 py-12 text-center text-sm text-ink-soft">No users match.</p>}
        <div className="px-5 py-3 text-sm text-ink-soft">
          {list.length} {list.length === 1 ? "user" : "users"}
        </div>
      </div>

      {(open === "new" || editing) && <UserDialog key={open} member={editing} onClose={() => setOpen(null)} />}
    </div>
  );
}
