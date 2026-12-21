import { addDays } from "@/lib/data";
import type { Thread } from "@/lib/messages";
import type { Tender } from "@/lib/tenders";
import { DEFAULT_EXCLUSIONS, DEFAULT_TERMS, type Lead, type Quote, type RateItem } from "@/lib/quotes";

const owner = "Sam Kowalski";

export const seedLeads: Lead[] = [
  { id: "ld-1", name: "Rear extension and deck, 14 Bay Street", client: "Priya and Daniel Shah", contact: "Priya Shah", phone: "0412 555 019", email: "priya.shah@example.com", address: "14 Bay Street, Brighton NSW 2216", source: "Referral", value: 285000, stage: "Quoted", owner, due: addDays(2), notes: "Wants a start before Easter. Asked about the deck timber.", createdOn: addDays(-18) },
  { id: "ld-2", name: "Four-unit townhouse, 7 Orchard Lane", client: "Orchard Lane Developments", contact: "Mei Tan", phone: "0433 555 227", email: "mei@orchardlane.example.com", address: "7 Orchard Lane, Marrickville NSW 2204", source: "Tender", value: 2150000, stage: "Lead", owner, due: addDays(0), notes: "Tender closes in two weeks. Drawings in the project folder.", createdOn: addDays(-9) },
  { id: "ld-3", name: "Kitchen and bathroom renovation, 3 Wattle Court", client: "Tom Hartigan", contact: "Tom Hartigan", phone: "0498 555 340", email: "tom.hartigan@example.com", address: "3 Wattle Court, Penrith NSW 2750", source: "Website", value: 96000, stage: "Lead", owner, due: addDays(-1), notes: "Found us online. Site visit not booked yet.", createdOn: addDays(-4) },
  { id: "ld-4", name: "Warehouse fit-out, Unit 5 Ridge Road", client: "Northline Logistics", contact: "Aaron Pike", phone: "0421 555 876", email: "aaron.pike@northline.example.com", address: "Unit 5, 22 Ridge Road, Silverwater NSW 2128", source: "Repeat client", value: 410000, stage: "Quoted", owner, due: addDays(1), notes: "Asked for a lower price on the mezzanine. Holding at the quoted margin.", createdOn: addDays(-30) },
  { id: "ld-5", name: "Granny flat, 61 Hillcrest Avenue", client: "Linda Okafor", contact: "Linda Okafor", phone: "0407 555 612", email: "linda.okafor@example.com", address: "61 Hillcrest Avenue, Castle Hill NSW 2154", source: "Architect or designer", value: 175000, stage: "Accepted", owner, due: "", notes: "Signed. Starts next month.", createdOn: addDays(-45), plannedStart: addDays(30), durationWeeks: 14 },
  { id: "ld-7", name: "14 Marsh Ave", client: "Harlow Developments", contact: "Grant Harlow", phone: "0400 555 118", email: "grant@harlow.example.com", address: "14 Marsh Avenue, Randwick NSW 2031", source: "Repeat client", value: 3200000, stage: "Job in progress", owner, due: "", notes: "Won last year. Under way.", createdOn: addDays(-120), projectId: "p-marsh" },
  { id: "ld-6", name: "Medical centre fit-out, Shop 2 Plaza Drive", client: "Greenway Health", contact: "Dr Helen Yu", phone: "0419 555 304", email: "helen.yu@greenway.example.com", address: "Shop 2, 40 Plaza Drive, Parramatta NSW 2150", source: "Tender", value: 520000, stage: "Lost", owner, due: "", notes: "", createdOn: addDays(-60), lostReason: "Another builder was cheaper" },
];

const L = (id: string, section: string, code: string, description: string, qty: number, unit: string, rate: number, type: Quote["lines"][number]["type"]) => ({ id, section, code, description, qty, unit, rate, type });

export const seedQuotes: Quote[] = [
  {
    id: "qu-1", leadId: "ld-1", number: "Q-0001", revision: 1, title: "Rear extension and deck", status: "Sent", issuedOn: addDays(-12), sentOn: addDays(-12), validDays: 30, markupPct: 15, terms: DEFAULT_TERMS, exclusions: DEFAULT_EXCLUSIONS,
    lines: [
      L("l1", "Preliminaries", "01", "Site establishment, fencing and amenities", 1, "lump sum", 9500, "Other"),
      L("l2", "Preliminaries", "01", "Site supervision", 14, "wk", 1850, "Labour"),
      L("l3", "Site and earthworks", "02", "Excavation and levelling for slab", 62, "m³", 78, "Plant"),
      L("l4", "Concrete", "03", "Slab on ground including reinforcement", 48, "m²", 168, "Subcontract"),
      L("l5", "Framing", "04", "Wall and roof framing, supply and fix", 48, "m²", 290, "Material"),
      L("l6", "Framing", "04", "Carpentry labour, framing and lock-up", 420, "hr", 92, "Labour"),
      L("l7", "Finishes", "07", "Internal linings, paint and flooring", 48, "m²", 420, "Subcontract"),
      L("l8", "Finishes", "07", "Hardwood deck, 28 m²", 28, "m²", 520, "Subcontract"),
    ],
  },
  {
    id: "qu-2", leadId: "ld-4", number: "Q-0002", revision: 1, title: "Warehouse fit-out, mezzanine and offices", status: "Sent", issuedOn: addDays(-20), sentOn: addDays(-20), validDays: 30, markupPct: 12, terms: DEFAULT_TERMS, exclusions: DEFAULT_EXCLUSIONS,
    lines: [
      L("m1", "Preliminaries", "01", "Site establishment and supervision", 1, "lump sum", 34000, "Other"),
      L("m2", "Structure", "05", "Steel mezzanine, supply and install", 1, "lump sum", 148000, "Subcontract"),
      L("m3", "Structure", "05", "Mezzanine floor and stairs", 96, "m²", 380, "Subcontract"),
      L("m4", "Services", "08", "Electrical and data fit-out", 1, "lump sum", 62000, "Subcontract"),
      L("m5", "Services", "08", "Fire services and exit lighting", 1, "lump sum", 24000, "Subcontract"),
      L("m6", "Finishes", "07", "Office partitions, ceilings and paint", 140, "m²", 310, "Subcontract"),
    ],
  },
  {
    id: "qu-3", leadId: "ld-5", number: "Q-0003", revision: 1, title: "Granny flat", status: "Accepted", issuedOn: addDays(-40), sentOn: addDays(-40), decidedOn: addDays(-32), acceptedBy: "Linda Okafor", validDays: 30, markupPct: 14, terms: DEFAULT_TERMS, exclusions: DEFAULT_EXCLUSIONS,
    lines: [
      L("g1", "Preliminaries", "01", "Site establishment and supervision", 1, "lump sum", 12000, "Other"),
      L("g2", "Slab and frame", "03", "Slab, framing and roof, 60 m²", 60, "m²", 1150, "Subcontract"),
      L("g3", "Fit-out", "07", "Kitchen, bathroom and finishes", 1, "lump sum", 54000, "Subcontract"),
      L("g4", "Services", "08", "Plumbing and electrical", 1, "lump sum", 21000, "Subcontract"),
    ],
  },
];

const R = (id: string, code: string, description: string, unit: string, rate: number, type: RateItem["type"]): RateItem => ({ id, code, description, unit, rate, type });

export const seedRates: RateItem[] = [
  R("ra-1", "01", "Site establishment, fencing and amenities", "lump sum", 9500, "Other"),
  R("ra-2", "01", "Site supervision", "wk", 1850, "Labour"),
  R("ra-3", "01", "Skip bin, 6 m³", "no.", 480, "Other"),
  R("ra-4", "02", "Bulk excavation", "m³", 78, "Plant"),
  R("ra-5", "02", "Import and compact fill", "m³", 92, "Material"),
  R("ra-6", "03", "Concrete slab on ground, reinforced", "m²", 168, "Subcontract"),
  R("ra-7", "03", "Concrete footings", "m³", 640, "Subcontract"),
  R("ra-8", "04", "Wall framing, supply and fix", "m²", 118, "Material"),
  R("ra-9", "04", "Roof framing and trusses", "m²", 172, "Material"),
  R("ra-10", "04", "Carpenter", "hr", 92, "Labour"),
  R("ra-11", "05", "Structural steel, supply and install", "t", 7800, "Subcontract"),
  R("ra-12", "06", "Roof sheeting, supply and fix", "m²", 96, "Subcontract"),
  R("ra-13", "07", "Plasterboard lining and set", "m²", 58, "Subcontract"),
  R("ra-14", "07", "Internal painting", "m²", 32, "Subcontract"),
  R("ra-15", "07", "Floor tiling, supply and lay", "m²", 165, "Subcontract"),
  R("ra-16", "08", "Electrical rough-in and fit-off", "lump sum", 14500, "Subcontract"),
  R("ra-17", "08", "Plumbing rough-in and fit-off", "lump sum", 12800, "Subcontract"),
  R("ra-18", "09", "Scaffold hire, per week", "wk", 1450, "Plant"),
];

export const seedTenders: Tender[] = [
  {
    id: "tn-1", leadId: "ld-2", trade: "Scaffolding", title: "Four-unit townhouse, 7 Orchard Lane", scope: "Perimeter scaffold to two storeys, stair access, and a loading bay at the front. Hire for 14 weeks.", due: addDays(9), createdOn: addDays(-1), from: "Northgate Builders", files: [],
    invites: [{ subId: "s-apex", status: "Invited" }],
  },
  {
    id: "tn-2", leadId: "ld-1", trade: "Electrical", title: "Rear extension and deck, 14 Bay Street", scope: "New board upgrade, power and lighting to the extension, two outdoor points on the deck.", due: addDays(5), createdOn: addDays(-14), from: "Northgate Builders", files: [],
    invites: [{ subId: "s-volt", status: "Priced", price: 14800, note: "Allows for a new switchboard. Excludes light fittings.", respondedOn: addDays(-11), by: "subcontractor" }],
  },
];

export const seedThreads: Thread[] = [
  {
    id: "th-volt", kind: "sub", ref: "s-volt", seen: { builder: 2, "sub:s-volt": 3 },
    messages: [
      { id: "m1", who: "builder", by: owner, text: "Hi Priya, can you price the electrical for the Bay Street extension?", at: `${addDays(-14)}T08:40`, tenderId: "tn-2" },
      { id: "m2", who: "sub:s-volt", by: "Priya Nair", text: "Price sent: $14,800 before GST. Allows for a new switchboard.", at: `${addDays(-11)}T15:05`, tenderId: "tn-2" },
      { id: "m3", who: "sub:s-volt", by: "Priya Nair", text: "Is the client supplying the light fittings?", at: `${addDays(-1)}T11:20` },
    ],
  },
  {
    id: "th-apex", kind: "sub", ref: "s-apex", seen: { builder: 1 },
    messages: [{ id: "m4", who: "builder", by: owner, text: "Hi Luca, we would like your price for the scaffold on Orchard Lane.", at: `${addDays(-1)}T09:15`, tenderId: "tn-1" }],
  },
  {
    id: "th-marsh", kind: "project", ref: "p-marsh", seen: { builder: 1 },
    messages: [{ id: "m5", who: "builder", by: owner, text: "Concrete pour is booked for Thursday 7am. Keep the Level 3 access clear from Wednesday afternoon.", at: `${addDays(-1)}T14:30` }],
  },
];
