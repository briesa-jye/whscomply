/** An Enterprise enquiry: the fields asked, in the order they are read back. */
export const ENQUIRY_FIELDS = [
  ["name", "Name"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["company", "Company"],
  ["role", "Role"],
  ["state", "State"],
  ["projects", "Live projects"],
  ["workers", "People on site"],
  ["message", "About the business"],
] as const;

export type EnquiryField = (typeof ENQUIRY_FIELDS)[number][0];
export type Enquiry = Record<EnquiryField, string>;

const REQUIRED: EnquiryField[] = ["name", "email", "company", "projects", "message"];

/** Trim and cap whatever was posted, then say what is wrong with it, if anything. */
export function readEnquiry(input: unknown): { enquiry: Enquiry; error: string | null } {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const enquiry = Object.fromEntries(
    ENQUIRY_FIELDS.map(([k]) => [k, typeof raw[k] === "string" ? (raw[k] as string).trim().slice(0, k === "message" ? 3000 : 200) : ""]),
  ) as Enquiry;
  const missing = REQUIRED.find((k) => !enquiry[k]);
  if (missing) return { enquiry, error: `Please fill in: ${ENQUIRY_FIELDS.find(([k]) => k === missing)![1].toLowerCase()}.` };
  if (!/^\S+@\S+\.\S+$/.test(enquiry.email)) return { enquiry, error: "Enter a valid email address." };
  return { enquiry, error: null };
}

export const enquiryText = (e: Enquiry) =>
  ENQUIRY_FIELDS.filter(([k]) => e[k])
    .map(([k, label]) => `${label}: ${e[k]}`)
    .join("\n");
