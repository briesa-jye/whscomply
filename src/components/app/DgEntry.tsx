"use client";

import { Select } from "@/components/app/Select";
import { Field, field } from "./ui";
import {
  ADG_CLASSES,
  adgClassLabel,
  adgSuggested,
  dgCheck,
  emptySilica,
  SILICA_GUIDE,
  type DgInfo,
  type SilicaInfo,
} from "@/lib/data";
import type { SdsRead } from "@/lib/ai-types";

/** Fold what the AI read from an SDS into the classification, keeping anything it could not read. */
export function dgFromRead(r: SdsRead, prev: DgInfo): DgInfo {
  return {
    dg: r.dg === "yes" ? true : r.dg === "no" ? false : prev.dg,
    dgClass: r.dgClass || prev.dgClass,
    unNumber: r.unNumber || prev.unNumber,
    packingGroup: r.packingGroup || prev.packingGroup,
    shippingName: r.shippingName || prev.shippingName,
    signal: r.signal || prev.signal,
    hStatements: r.hStatements || prev.hStatements,
    silica: {
      ...(prev.silica ?? emptySilica()),
      contains:
        r.silica === "yes"
          ? true
          : r.silica === "no"
            ? false
            : (prev.silica?.contains ?? null),
      percent: r.silicaPercent || prev.silica?.percent || "",
    },
  };
}

/**
 * The GHS and dangerous goods part of a chemical form. GHS (SDS section 2) says what is hazardous
 * about it. The ADG (SDS section 14) says whether it is a dangerous good for transport and storage.
 * The system cross-checks the two and flags a mismatch, but the SDS is the authority.
 */
export function DgEntry({
  value,
  onChange,
  disabled,
}: {
  value: DgInfo;
  onChange: (next: DgInfo) => void;
  disabled?: boolean;
}) {
  const set = (patch: Partial<DgInfo>) => onChange({ ...value, ...patch });
  const check = dgCheck(value);
  const hint = adgSuggested(value.hStatements);
  const sil = value.silica ?? emptySilica();
  const setSil = (patch: Partial<SilicaInfo>) =>
    set({ silica: { ...sil, ...patch } });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="GHS signal word"
          hint="SDS section 2"
        >
          <Select
            value={value.signal}
            disabled={disabled}
            onChange={(e) => set({ signal: e.target.value as DgInfo["signal"] })}
            className={field}
          >
            <option value="" disabled>
              Choose
            </option>
            <option>Danger</option>
            <option>Warning</option>
            <option value="None">None shown</option>
          </Select>
        </Field>
        <Field
          label="GHS hazard statements"
          hint="every H code in SDS section 2"
        >
          <input
            value={value.hStatements}
            disabled={disabled}
            onChange={(e) => set({ hStatements: e.target.value.toUpperCase() })}
            placeholder="H225, H319, H336"
            className={field}
          />
        </Field>
      </div>

      <Field
        label="Dangerous good under the ADG?"
        hint="SDS section 14"
      >
        <Select
          value={value.dg === null ? "" : value.dg ? "yes" : "no"}
          disabled={disabled}
          onChange={(e) =>
            set({
              dg: e.target.value === "" ? null : e.target.value === "yes",
              ...(e.target.value === "no"
                ? { dgClass: "", unNumber: "", packingGroup: "", shippingName: "" }
                : {}),
            })
          }
          className={field}
        >
          <option value="" disabled>
            Choose
          </option>
          <option value="yes">Yes, it is a dangerous good</option>
          <option value="no">No, the SDS says it is not</option>
        </Select>
      </Field>

      {value.dg === null && hint.length > 0 && (
        <p className="rounded-xl bg-tint px-4 py-2.5 text-xs">
          The hazard statements usually point to{" "}
          {hint.map((c) => adgClassLabel(c)).join(" or ")}. Confirm against
          section 14 of the SDS.
        </p>
      )}

      {value.dg && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ADG class">
            <Select
              value={value.dgClass}
              disabled={disabled}
              onChange={(e) => set({ dgClass: e.target.value })}
              className={field}
            >
              <option value="" disabled>
                Choose
              </option>
              {ADG_CLASSES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="UN number" hint="four digits">
            <input
              value={value.unNumber}
              disabled={disabled}
              inputMode="numeric"
              maxLength={6}
              onChange={(e) => set({ unNumber: e.target.value.replace(/\D/g, "").slice(0, 4) })}
              placeholder="1993"
              className={field}
            />
          </Field>
          <Field label="Packing group" hint="if shown">
            <Select
              value={value.packingGroup}
              disabled={disabled}
              onChange={(e) =>
                set({ packingGroup: e.target.value as DgInfo["packingGroup"] })
              }
              className={field}
            >
              <option value="">Not shown</option>
              <option>I</option>
              <option>II</option>
              <option>III</option>
            </Select>
          </Field>
          <Field label="Proper shipping name">
            <input
              value={value.shippingName}
              disabled={disabled}
              onChange={(e) => set({ shippingName: e.target.value })}
              placeholder="FLAMMABLE LIQUID, N.O.S."
              className={field}
            />
          </Field>
        </div>
      )}

      {check && (
        <p className="rounded-xl bg-accent/15 px-4 py-2.5 text-xs font-medium">
          {check}
        </p>
      )}

      <div className="space-y-4 border-t border-line pt-4">
        <Field
          label="Contains crystalline silica?"
          hint="SDS section 3. Concrete, mortar, brick, tiles and stone do"
        >
          <Select
            value={sil.contains === null ? "" : sil.contains ? "yes" : "no"}
            disabled={disabled}
            onChange={(e) =>
              setSil(
                e.target.value === "no"
                  ? { contains: false, percent: "", engineeredStone: false, work: "" }
                  : { contains: e.target.value === "" ? null : true },
              )
            }
            className={field}
          >
            <option value="" disabled>
              Choose
            </option>
            <option value="yes">Yes, it contains crystalline silica</option>
            <option value="no">No, the SDS does not list it</option>
          </Select>
        </Field>
        {sil.contains && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Crystalline silica content" hint="from section 3, or write Not stated">
                <input
                  value={sil.percent}
                  disabled={disabled}
                  onChange={(e) => setSil({ percent: e.target.value })}
                  placeholder="10 to 30%"
                  className={field}
                />
              </Field>
              <Field label="Work that makes the dust">
                <input
                  value={sil.work}
                  disabled={disabled}
                  onChange={(e) => setSil({ work: e.target.value })}
                  placeholder="Cutting, grinding, drilling"
                  className={field}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={sil.engineeredStone}
                disabled={disabled}
                onChange={(e) => setSil({ engineeredStone: e.target.checked })}
                className="accent-[var(--ink)]"
              />
              It is engineered stone, such as a benchtop slab
            </label>
            {sil.engineeredStone && (
              <p className="rounded-xl bg-accent/15 px-4 py-2.5 text-xs font-medium">
                {SILICA_GUIDE.engineered}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
