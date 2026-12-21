"use client";

import { useState } from "react";
import { Select } from "@/components/app/Select";
import { field } from "@/components/app/ui";
import { classListText } from "@/lib/hrw-worker";
import { ticketNeeds } from "@/lib/worker-onboarding";
import { minimumText, OTHER_ROLE, isListedRole, WORK_ROLES } from "@/lib/worker-roles";

/** What a role will be asked for, in a sentence: the white card, and each licence with its lowest class. */
export function roleAsks(role: string): string {
  const needs = ticketNeeds(role);
  const national = needs.flatMap((n) =>
    n.hrw ? [`a high risk work licence (${classListText(n.hrw.accepted)})`] : n.card ? [`a ${n.title.toLowerCase()}`] : [],
  );
  if (national.length) return `a white card, and ${national.join(" and ")}.`;
  const lic = needs.filter((n) => n.licence);
  if (lic.length === 0) return "a white card.";
  const parts = lic.map((n) => {
    const min = n.licence ? minimumText(n.licence) : "";
    const what = n.licence!.label;
    return n.licence!.classes
      ? `a ${what}${min ? ` (${min})` : ", with the crane class they hold"}`
      : `a ${what}`;
  });
  return `a white card, and ${parts.join(" and ")}.`;
}

/**
 * The role picker. The role decides which licences are asked for, so it is a list of the common roles; anything
 * else can be typed in. Words in a typed role (for example "scaffold supervisor") still trigger the licence.
 */
export function RoleField({
  value,
  onChange,
  required = true,
}: {
  value: string;
  onChange: (role: string) => void;
  required?: boolean;
}) {
  const [custom, setCustom] = useState(() => !!value && !isListedRole(value));
  const picked = custom ? OTHER_ROLE : value;
  return (
    <div>
      <Select
        value={picked}
        required={required}
        onChange={(e) => {
          if (e.target.value === OTHER_ROLE) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
        className={field}
      >
        <option value="" disabled>
          Choose a role
        </option>
        {WORK_ROLES.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={OTHER_ROLE}>Other (type it in)</option>
      </Select>
      {custom && (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="What is their role or trade?"
          aria-label="Role or trade"
          className={field}
        />
      )}
      {value.trim() && <p className="mt-1.5 text-xs text-ink-soft">They will be asked for: {roleAsks(value)}</p>}
    </div>
  );
}
