"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { Cell, useSales } from "@/components/app/QuotesUi";
import { Actions, fd, Shell } from "@/components/app/forms";
import { btnDark, Card, Chips, EmptyState, Field, field, PageHeading } from "@/components/app/ui";
import { COST_TYPES, UNITS, type CostType } from "@/lib/quotes";

const note = (act: string, to: string) => ({ area: "Quotes" as const, projectId: "", act, to });

export default function RatesPage() {
  const { s } = useSales();
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<"All" | CostType>("All");
  const [find, setFind] = useState("");

  const list = s.rates
    .filter((r) => type === "All" || r.type === type)
    .filter((r) => `${r.code} ${r.description}`.toLowerCase().includes(find.toLowerCase()))
    .sort((a, b) => a.code.localeCompare(b.code) || a.description.localeCompare(b.description));
  const num = (v: string) => Math.max(0, Number(v.replace(/[$,\s]/g, "")) || 0);

  return (
    <>
      <PageHeading
        title="Rate library"
        sub="The prices you use again and again. Add them to a quote in one click, then adjust the quantity."
        actions={
          <button type="button" onClick={() => setAdding(true)} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> New rate
          </button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Chips value={type} options={["All", ...COST_TYPES]} onChange={setType} label="Type" />
          <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search rates" aria-label="Search rates" className={`${field} max-w-60`} />
        </div>
        {list.length === 0 ? (
          <EmptyState title="No rates here." body="Add the items you price often so quotes take minutes." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="w-20 py-2.5 pl-5 pr-1 font-medium">Code</th>
                  <th scope="col" className="px-1 py-2.5 font-medium">Description</th>
                  <th scope="col" className="w-28 px-1 py-2.5 font-medium">Unit</th>
                  <th scope="col" className="w-28 px-1 py-2.5 text-right font-medium">Rate</th>
                  <th scope="col" className="w-32 px-1 py-2.5 font-medium">Type</th>
                  <th scope="col" className="w-10 py-2.5 pr-3"><span className="sr-only">Delete</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className="py-0.5 pl-3 pr-0.5"><Cell label="Code" value={r.code} onCommit={(v) => s.patch("rates", r.id, { code: v })} /></td>
                    <td className="px-0.5"><Cell label="Description" value={r.description} onCommit={(v) => s.patch("rates", r.id, { description: v })} /></td>
                    <td className="px-0.5">
                      <Select aria-label="Unit" value={r.unit} onChange={(e) => s.patch("rates", r.id, { unit: e.target.value })} className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line">
                        {(UNITS.includes(r.unit) ? UNITS : [...UNITS, r.unit]).map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-0.5"><Cell label="Rate" number value={r.rate} onCommit={(v) => s.patch("rates", r.id, { rate: num(v) })} /></td>
                    <td className="px-0.5">
                      <Select aria-label="Cost type" value={r.type} onChange={(e) => s.patch("rates", r.id, { type: e.target.value as CostType })} className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm hover:border-line">
                        {COST_TYPES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Select>
                    </td>
                    <td className="pr-3 text-right">
                      <button type="button" aria-label={`Delete ${r.description}`} onClick={() => window.confirm("Delete this rate? Quotes already using it keep their price.") && s.remove("rates", r.id)} className="rounded-md p-1.5 text-ink-soft hover:bg-tint hover:text-ink">
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">Rates are before margin and GST.</p>
      </Card>

      {adding && (
        <Shell title="New rate" sub="An item you price often." onClose={() => setAdding(false)}>
          <form
            onSubmit={(e) => {
              const g = fd(e);
              s.add("rates", { code: g("code"), description: g("description"), unit: g("unit") || "item", rate: num(g("rate")), type: (g("type") || "Other") as CostType }, note(`added the rate ${g("description")}`, "Added"));
              setAdding(false);
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <Field label="Description" className="sm:col-span-2">
              <input name="description" required className={field} placeholder="Concrete slab on ground, reinforced" />
            </Field>
            <Field label="Cost code">
              <input name="code" className={field} placeholder="03" />
            </Field>
            <Field label="Unit">
              <Select name="unit" defaultValue="item" className={field}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            </Field>
            <Field label="Rate before GST ($)">
              <input name="rate" type="number" min="0" step="0.01" required className={field} />
            </Field>
            <Field label="Type">
              <Select name="type" defaultValue="Subcontract" className={field}>
                {COST_TYPES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Actions onClose={() => setAdding(false)} submit="Add rate" />
            </div>
          </form>
        </Shell>
      )}
    </>
  );
}
