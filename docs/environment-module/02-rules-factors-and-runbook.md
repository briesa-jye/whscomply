# Rules, rates and factors: how to update them

Nothing in application code holds a rate, threshold or factor. They are data, each with a source, and each shows its verification status in the interface (Environment and waste, Rules and rates).

## What is verified today

Nothing. Every row is `verified: false` and `retrieved: null`.

| Data | Status |
|---|---|
| NSW waste classes (six classes) | From the POEO Act Schedule 1 and the EPA classification guidelines, as described to the author. Not checked against the Act. |
| Levy rates 2025-26 ($174.20 Metropolitan, $100.30 Regional) | Supplied by the project owner from the EPA page. Not checked. |
| Levy rates 2026-27 | **Not loaded.** Loads dated from 1 July 2026 show "rate not loaded". |
| Levy areas by suburb | A short list, not the EPA's list. Confirm each, or pick the area by hand per project. |
| Tracking rules (asbestos 100 kg or 10 m² per load, levy-area waste leaving the state, special waste) | Not checked. Thresholds and exemptions must be confirmed. |
| Emission factors | **Placeholders** so the maths runs. Not published figures. Do not use in reporting. |

A person who owns compliance should check each row against its source, then set `verified: true` and `retrieved` to the date.

## Annual runbook: 1 July

1. Open the EPA waste levy page and read the new Metropolitan and Regional rates.
2. In the module, Rules and rates, add each rate (area, rate, from 1 July, to 30 June) as an Owner or Admin. It is stored as a workspace rate, shown as "Added here".
3. Better, for every customer: add the rows to `NSW_LEVY_RATES` in `src/lib/env/rules-nsw.ts` with the source and `verified: true` once checked, and release.
4. Old loads keep the rate that applied on their date. Loads with no rate show "rate not loaded" until step 2 or 3 is done.
5. Check that levy estimates on open projects look right.

## Emission factor year

1. Read the published tables (National Greenhouse Accounts Factors, or the NABERS / embodied carbon databook, whichever the business has chosen as its default for Scope 3 reporting).
2. Add a new `EmissionFactorSet` (new id, year, source, `status: "verified"` once checked) and list it in `FACTOR_SETS`.
3. In Rules and rates, pick the new set and press **Recalculate verified loads**. Old results stay, marked superseded, so earlier reports can be reproduced.

## Adding a rule or a state

Follow `01-architecture-and-data-model.md`. Add tests for any new threshold next to the existing ones in `src/lib/env/__tests__`.

## Points to confirm with a lawyer or compliance adviser before customers rely on this

- The exact duty-of-care and unlawful-disposal offences, and the pollution-incident notification duty. The incident prompt is wording only and gives no section numbers.
- Record-retention periods that apply to waste producers (the default of 4 years is a setting, not advice).
- Whether the EPA public register of licences can be queried by software. The module does not call it: users type in what they found and the date.
- ABN Lookup terms. The module does not call it either.
- The scope: the module records and supports. It does not submit anything to the EPA.
