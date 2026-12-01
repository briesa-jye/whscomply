import {
  DRAFT_FACTORS_2026,
  NSW_CLASSES,
  NSW_LEVY_AREAS,
  NSW_LEVY_RATES,
  NSW_MATERIALS,
  NSW_TRACKING,
} from "./rules-nsw";
import type {
  EmissionFactorSet,
  Jurisdiction,
  LevyAreaLocation,
  LevyRate,
  MaterialType,
  TrackingRule,
  WasteClass,
} from "./types";

/**
 * Everything the services need to know about one state. Adding Queensland, Victoria or Western Australia means
 * adding a data file like `rules-nsw.ts` and registering it here. The services never mention a state by name.
 */
export type JurisdictionAdapter = {
  jurisdiction: Jurisdiction;
  name: string;
  classes: WasteClass[];
  materials: MaterialType[];
  levyRates: LevyRate[];
  levyAreas: LevyAreaLocation[];
  tracking: TrackingRule[];
  /** the name of the authority and of its tracking system, for wording */
  regulator: string;
  /** one-line notice shown with every verdict and export */
  disclaimer: string;
};

export const NSW: JurisdictionAdapter = {
  jurisdiction: "NSW",
  name: "New South Wales",
  classes: NSW_CLASSES,
  materials: NSW_MATERIALS,
  levyRates: NSW_LEVY_RATES,
  levyAreas: NSW_LEVY_AREAS,
  tracking: NSW_TRACKING,
  regulator: "NSW EPA",
  disclaimer:
    "This records and supports your waste decisions. It is not legal advice. You remain responsible for compliance with the Protection of the Environment Operations Act 1997 and the EPA's requirements.",
};

const ADAPTERS: Partial<Record<Jurisdiction, JurisdictionAdapter>> = { NSW };

export const AVAILABLE_JURISDICTIONS = Object.keys(ADAPTERS) as Jurisdiction[];

export const adapterFor = (j: Jurisdiction): JurisdictionAdapter => ADAPTERS[j] ?? NSW;

export const FACTOR_SETS: EmissionFactorSet[] = [DRAFT_FACTORS_2026];

export const factorSetFor = (id: string): EmissionFactorSet =>
  FACTOR_SETS.find((f) => f.id === id) ?? FACTOR_SETS[0];

/** True when a rate, rule or factor still needs a person to check it against its source. */
export const unverified = (s: { verified: boolean }) => !s.verified;
