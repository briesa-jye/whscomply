"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { AttachmentStrip } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { TicketForm } from "@/components/app/forms";
import { Avatar, btnLight, Card, Chips, EmptyState, Pill } from "@/components/app/ui";
import { daysUntil, expiryOf, type Worker } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { checkText } from "@/lib/hrw-worker";
import { filterPersonnel, PERSONNEL_STATUSES, ticketHealth, type PersonnelStatus, type PersonnelView } from "@/lib/personnel";
import { onboardingState } from "@/lib/worker-onboarding";

/**
 * A list of workers with their tickets, which open in place. Used by Personnel and by a subcontractor's own page, so the two
 * never differ. `top` sits above the search, for the choice of whose workers to show.
 */
export function WorkerDirectory({
  workers,
  view = "all",
  sub = "",
  showCompany = true,
  top,
  emptyBody,
}: {
  workers: Worker[];
  view?: PersonnelView;
  sub?: string;
  /** show each worker's employer, or (on that employer's own page) the projects they are on */
  showCompany?: boolean;
  top?: ReactNode;
  emptyBody: string;
}) {
  const s = useScope();
  const [f, setF] = useState<PersonnelStatus>("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [ticketFor, setTicketFor] = useState<Worker | null>(null);

  const onSiteIds = useMemo(() => new Set(s.projects.flatMap((p) => p.onSite)), [s.projects]);
  const companyName = (id: string) => (id === "own" ? s.settings.company.name : (s.subs.find((x) => x.id === id)?.name ?? "Unknown"));
  const projectNames = (w: Worker) => w.projects.map((id) => s.projects.find((p) => p.id === id)?.name).filter(Boolean).join(", ");
  const list = filterPersonnel(workers, { view, sub, q, status: f, onSite: onSiteIds, warnDays: s.settings.warnDays, companyName });

  return (
    <>
      <Card>
        {top}
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={showCompany ? "Search name, trade or company" : "Search name or trade"}
              aria-label="Search workers"
              className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
          </label>
          <Chips value={f} options={PERSONNEL_STATUSES} onChange={setF} label="Status" />
        </div>

        {list.length === 0 ? (
          <EmptyState title="No workers match." body={emptyBody} />
        ) : (
          <ul>
            {list.map((w, i) => {
              const h = ticketHealth(w, s.settings.warnDays);
              const isOpen = open === w.id;
              return (
                <li key={w.id} className="border-b border-line last:border-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : w.id)}
                    className="grid w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-tint/60 md:grid-cols-[1.6fr_1.2fr_1fr_auto]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar
                        initials={w.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                        tone={(i % 3) as 0 | 1 | 2}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {w.name}
                        </span>
                        <span className="block truncate text-xs text-ink-soft">
                          {w.role}
                        </span>
                      </span>
                    </span>
                    <span className="truncate text-sm text-ink-soft">
                      {showCompany ? companyName(w.company) : projectNames(w) || "No project yet"}
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      {onSiteIds.has(w.id) && (
                        <Pill tone="neutral">On site</Pill>
                      )}
                      {onboardingState(w) === "waiting" && <Pill tone="owed">Onboarding needed</Pill>}
                      <Pill tone={h === "ok" ? "ok" : "owed"}>
                        {h === "expired"
                          ? "Ticket expired"
                          : h === "soon"
                            ? "Expiring"
                            : "Valid"}
                      </Pill>
                    </span>
                    <Icon
                      name="arrow"
                      className={`h-4 w-4 justify-self-end text-ink-soft transition-transform ${isOpen ? "rotate-90" : ""}`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-line bg-bg px-5 py-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                          Tickets and licences · {w.phone || "no phone"}
                        </p>
                        <button
                          type="button"
                          onClick={() => setTicketFor(w)}
                          className={`${btnLight} !px-3 !py-1.5 text-xs`}
                        >
                          <Icon name="plus" className="h-3.5 w-3.5" /> Add
                          ticket
                        </button>
                      </div>
                      {onboardingState(w) === "waiting" && (
                        <p className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
                          <span className="min-w-0 flex-1">
                            Added by {w.onboarding?.addedBy}. Their white card and licences are not on file yet, so they cannot be approved or sign on.
                          </span>
                          <Link href={`/dashboard/people/${w.id}/onboarding`} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                            Open onboarding
                          </Link>
                        </p>
                      )}
                      {w.tickets.length === 0 ? (
                        <p className="text-sm text-ink-soft">
                          No tickets on file.
                        </p>
                      ) : (
                        <ul className="grid gap-2 sm:grid-cols-2">
                          {w.tickets.map((t) => {
                            const e = expiryOf(t.expires, s.settings.warnDays);
                            return (
                              <li
                                key={t.id}
                                className="flex items-start gap-3 rounded-xl border border-line bg-surface px-3 py-2.5"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold">
                                    {t.kind}
                                  </span>
                                  <span className="block truncate text-xs text-ink-soft">
                                    {t.state ? `${t.state} · ` : ""}
                                    {t.classes?.length ? `Class ${t.classes.join(", ")} · ` : ""}No. {t.number} ·{" "}
                                    {t.expires
                                      ? `exp. ${fmtDate(t.expires)}`
                                      : "no expiry"}
                                  </span>
                                  {t.files?.length ? (
                                    <span className="mt-2 block">
                                      <AttachmentStrip files={t.files} />
                                    </span>
                                  ) : null}
                                </span>
                                <Pill
                                  tone={
                                    e === "expired"
                                      ? "solid"
                                      : e === "soon"
                                        ? "owed"
                                        : "ok"
                                  }
                                >
                                  {e === "expired"
                                    ? "Expired"
                                    : e === "soon"
                                      ? `${daysUntil(t.expires as string)}d`
                                      : "Valid"}
                                </Pill>
                                {checkText(t) && <span className="text-xs text-ink-soft">{checkText(t)}</span>}
                                <button
                                  type="button"
                                  aria-label={`Remove ${t.kind}`}
                                  onClick={() => s.removeTicket(w.id, t.id)}
                                  className="text-ink-soft hover:text-ink"
                                >
                                  <Icon name="close" className="h-4 w-4" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            window.confirm(
                              `Remove ${w.name} from the workforce?`,
                            ) && s.removeWorker(w.id)
                          }
                          className="text-xs font-semibold text-ink-soft underline hover:text-ink"
                        >
                          Remove worker
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {ticketFor && <TicketForm name={ticketFor.name} onClose={() => setTicketFor(null)} onSave={(t) => s.addTicket(ticketFor.id, t)} />}
    </>
  );
}
