"use client";

import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { field } from "@/components/app/ui";
import { nodesOf, SEP } from "@/lib/locations";

/**
 * Pick a level, unit or room from the project's list. A project with no list yet gets a plain box, and a place saved
 * under an older name still shows, so nothing already recorded is lost.
 */
export function LocationField({
  projectId,
  name,
  value,
  defaultValue,
  onChange,
  required,
}: {
  projectId: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  required?: boolean;
}) {
  const { projects } = useScope();
  const nodes = nodesOf(projects.find((p) => p.id === projectId)?.locations ?? []);
  const current = value ?? defaultValue ?? "";
  if (!nodes.length)
    return (
      <input
        name={name}
        required={required}
        className={field}
        placeholder="Level, unit or room"
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        onChange={(e) => onChange?.(e.target.value)}
      />
    );
  const known = nodes.some((n) => n.path === current);
  return (
    // the key makes the list start again when the project changes, so a room from one job is never kept on another
    <Select key={projectId} name={name} required={required} value={value} defaultValue={value === undefined ? defaultValue : undefined} onChange={(e) => onChange?.(e.target.value)} className={field}>
      <option value="" disabled={required}>
        {required ? "Choose a place" : "Not set"}
      </option>
      {current && !known && <option value={current}>{current}</option>}
      {nodes.map((n) => (
        <option key={n.path} value={n.path}>
          {" ".repeat(n.depth)}
          {n.depth ? `${SEP.trim()} ` : ""}
          {n.name}
        </option>
      ))}
    </Select>
  );
}
