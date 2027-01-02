import type { Point } from "@/lib/admin-stats";

type Off = { ok: false; message: string };
export type Overview = {
  account:
    | Off
    | {
        ok: true;
        totals: { companies: number; users: number; aiRequests: number };
        signups: Point[];
        companies: { id: string; name: string; joined: string; sample: boolean; users: number; owner: string; aiRequests: number }[];
      };
  stripe:
    | Off
    | {
        ok: true;
        live: boolean;
        monthly: number;
        thisMonth: number;
        counts: { paying: number; trial: number; overdue: number; cancelled: number };
        revenue: Point[];
        plans: Record<string, { status: string; plan: string }>;
        recent: { id: string; at: string; who: string; amount: number; refunded: number; currency: string; status: string }[];
      };
  ai: Off | { ok: true; month: number; daily: Point[]; byModel: Point[] };
  enquiries: Off | { ok: true; rows: { id: number; details: Record<string, string>; emailed: boolean; at: string }[] };
  errors: Off | { ok: true; rows: { key: string; source: string; message: string; place: string; times: number; last: string }[] };
};
