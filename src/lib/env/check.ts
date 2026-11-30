import type { Subcontractor } from "../data";
import type { JurisdictionAdapter } from "./jurisdictions";
import { classOf } from "./services";
import type {
  CarrierProfile,
  CheckItem,
  CheckLevel,
  CheckResult,
  ClassificationRecord,
  Facility,
  RuleVersions,
  TrackingRecord,
  WasteMovement,
} from "./types";

const worst = (items: CheckItem[]): CheckLevel =>
  items.some((i) => i.level === "fail") ? "fail" : items.some((i) => i.level === "warn") ? "warn" : "pass";

const validOn = (expires: string | null | undefined, date: string) => !!expires && expires >= date;

/**
 * The lawful-disposal check for one load: the carrier, the facility, the paperwork, the class and tracking.
 * Every item says why and what to do next. A person verifies the result; the check does not verify anything itself.
 */
export function checkMovement(
  m: WasteMovement,
  ctx: {
    a: JurisdictionAdapter;
    facility?: Facility;
    carrier?: CarrierProfile;
    sub?: Subcontractor;
    classification?: ClassificationRecord;
    tracking?: TrackingRecord;
    versions: RuleVersions;
    now: string;
  },
): CheckResult {
  const { a, facility, carrier, sub, classification, tracking } = ctx;
  const cls = classOf(a, classification?.confirmedClass ?? m.classCode);
  const items: CheckItem[] = [];
  const add = (id: string, label: string, level: CheckLevel, reason: string, next?: string) =>
    items.push({ id, label, level, reason, next });

  // paperwork
  const hasFile = m.files.length > 0;
  if (!m.ticketNo && !hasFile)
    add("docket", "Docket and ticket", "fail", "There is no ticket number and no docket on file.", "Attach the docket or tip receipt and enter the ticket number.");
  else if (!m.ticketNo || !hasFile)
    add("docket", "Docket and ticket", "warn", m.ticketNo ? "A ticket number is entered but the docket itself is not attached." : "The docket is attached but the ticket number is missing.", "Add the missing one so the record stands on its own.");
  else add("docket", "Docket and ticket", "pass", "Ticket number entered and docket attached.");

  if (m.tonnesBasis === "estimated")
    add("weight", "Weight", "warn", "The weight is estimated from volume or bin size, not from a weighbridge ticket.", "Enter the weighbridge weight when the facility's invoice arrives.");
  else add("weight", "Weight", "pass", "Weighbridge weight recorded.");

  // classification
  if (classification?.needsAssessment && !(classification.labReports?.length))
    add("class", "Waste class", "fail", "This material needs a chemical assessment and no lab report is attached.", "Attach the lab report. The class cannot be relied on without it.");
  else if (!classification || classification.confirmedClass === null)
    add("class", "Waste class", "warn", "The class is a suggestion. Nobody has confirmed it yet.", "A responsible person confirms the class on the load.");
  else add("class", "Waste class", "pass", `Class confirmed as ${cls?.name ?? classification.confirmedClass} by ${classification.confirmedBy || "a named person"}.`);

  // carrier
  const needsLicence = !!cls && (cls.special || cls.hazardous || cls.code === "liquid");
  if (!m.carrierId) {
    add("carrier", "Carrier", "warn", "No carrier is recorded: the load is shown as carted by your own vehicles.", "Record the vehicle registration, or pick the carrier if it was a contractor.");
  } else if (!sub) {
    add("carrier", "Carrier", "fail", "The carrier is not in your subcontractor list.", "Add the carrier as a subcontractor and record its details.");
  } else {
    const probs: string[] = [];
    const next: string[] = [];
    if (!carrier) {
      probs.push("no waste-carrier details are recorded");
      next.push("Add the carrier's ABN and licence details.");
    } else {
      if (carrier.abnActive !== true) {
        probs.push(carrier.abnCheckedAt ? "its ABN was checked and is not active" : "its ABN has not been checked");
        next.push("Check the ABN and record the result.");
      }
      if (needsLicence && (!carrier.eplNo || !validOn(carrier.eplExpires, m.date))) {
        probs.push(!carrier.eplNo ? "it has no EPA licence recorded, which this class needs" : "its EPA licence had expired on the load date");
        next.push("Record a current EPA licence for this class of waste.");
      }
    }
    const pl = sub.docs.find((d) => /public liability/i.test(d.kind));
    if (!pl || !validOn(pl.expires, m.date)) {
      probs.push(!pl ? "no public liability insurance is on file" : "its public liability insurance had expired on the load date");
      next.push("Upload current public liability insurance.");
    }
    const hardFail = probs.some((p) => /expired|no EPA licence|not active/.test(p));
    add("carrier", "Carrier", probs.length ? (hardFail ? "fail" : "warn") : "pass", probs.length ? `${sub.name}: ${probs.join("; ")}.` : `${sub.name}: ABN active and insurance current${needsLicence ? ", EPA licence current" : ""}.`, next.length ? next.join(" ") : undefined);
  }

  // facility
  if (!facility && m.destination === "Reuse on site")
    add("facility", "Receiving facility", "pass", "Reused on this site, so no receiving facility is needed.");
  else if (!facility)
    add("facility", "Receiving facility", "fail", "No receiving facility is recorded.", "Pick or add the facility the load went to.");
  else {
    const classCode = classification?.confirmedClass ?? m.classCode;
    if (!facility.licenceNo)
      add("facility", "Receiving facility", "fail", `${facility.name} has no licence number on file.`, "Record its EPA licence number and check what it allows.");
    else if (!facility.accepts.includes(classCode))
      add("facility", "Receiving facility", "fail", `${facility.name} is not recorded as accepting ${cls?.name ?? classCode}.`, "Check its licence. Send the load somewhere that accepts this class.");
    else if (!facility.verifiedAt)
      add("facility", "Receiving facility", "warn", `${facility.name} accepts this class on paper but nobody has verified its licence.`, "Check the licence on the EPA register and record the date.");
    else add("facility", "Receiving facility", "pass", `${facility.name} accepts this class. Licence ${facility.licenceNo} verified ${facility.verifiedAt} by ${facility.verifiedBy || "a named person"}.`);
  }

  // tracking
  if (tracking?.required && tracking.status !== "Recorded")
    add("tracking", "EPA tracking", "fail", "Tracking applies to this load and no EPA reference is recorded.", "Record the consignment in the EPA system and enter the reference here.");
  else if (tracking?.required) add("tracking", "EPA tracking", "pass", `Tracked in the EPA system: ${tracking.externalRef}.`);
  else if (tracking && !tracking.confirmedAt)
    add("tracking", "EPA tracking", "warn", "The rules say tracking is not required, but a person has not confirmed that.", "Confirm the decision on the load.");
  else if (!tracking) add("tracking", "EPA tracking", "warn", "Tracking has not been assessed for this load.", "Run the tracking check.");
  else add("tracking", "EPA tracking", "pass", "Tracking not required, confirmed by a person.");

  return { ranAt: ctx.now, level: worst(items), items, versions: ctx.versions };
}
