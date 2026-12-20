"use client";

import { pageScrollTo } from "@/lib/scroll";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { SectionFields } from "@/components/app/ProjectFields";
import { SectionView } from "@/components/app/ProjectView";
import { btnDark, btnLight, Card, CardHead, EmptyState, Progress } from "@/components/app/ui";
import type { Project } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { ADMIN_ONLY_PROJECTS, canCreateProjects } from "@/lib/roles";
import {
  checks,
  completeness,
  draftFrom,
  projectPatch,
  SECTIONS,
  STEPS,
  stepProblems,
  type ProjectDraft,
  type SectionId,
} from "@/lib/projects";

export default function NewProjectPage() {
  const s = useStore();
  const router = useRouter();
  const [d, setD] = useState<ProjectDraft>(() => draftFrom(undefined, todayISO()));
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const set: <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => void = (k, v) => setD((x) => ({ ...x, [k]: v }));

  const cur = STEPS[step];
  const isReview = cur.id === "review";
  const draftProject = useMemo(() => ({ id: "draft", onSite: [], hours: 0, ...projectPatch(d) }) as Project, [d]);
  const list = useMemo(() => checks(draftProject, todayISO()), [draftProject]);
  const score = completeness(list);

  function go(to: number) {
    setProblems([]);
    setStep(to);
    setReached((r) => Math.max(r, to));
    pageScrollTo(0, true);
  }

  function next() {
    const p = stepProblems(cur.id, d);
    if (p.length) return setProblems(p);
    go(step + 1);
  }

  function create() {
    // every step's required fields are checked again, so jumping straight to the review cannot skip them
    for (let i = 0; i < STEPS.length - 1; i++) {
      const p = stepProblems(STEPS[i].id, d);
      if (p.length) {
        setStep(i);
        setProblems(p);
        pageScrollTo(0, true);
        return;
      }
    }
    const id = s.addProject({ ...projectPatch(d) });
    s.setProject(id);
    router.push(`/dashboard/projects/${id}`);
  }

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;

  if (!canCreateProjects(s))
    return (
      <Card>
        <EmptyState
          title={ADMIN_ONLY_PROJECTS}
          body="Ask an Owner or Admin to add the project, or to change your role in Settings, Team."
          action={
            <Link href="/dashboard/projects" className={btnDark}>
              Back to projects
            </Link>
          }
        />
      </Card>
    );

  return (
    <>
      <Link href="/dashboard/projects" className="mb-3 inline-block text-xs font-semibold underline max-lg:hidden">
        All projects
      </Link>
      <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">New project</h1>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft max-lg:hidden">
        Set the job up properly now and the rest of WHSCOMPLY, from SWMS to inductions, has what it needs. Only the fields marked required must be filled in. You can come back to anything later from the project page.
      </p>

      <ol className="my-6 flex w-full items-center max-lg:flex-wrap max-lg:gap-y-2" aria-label="Steps">
        {STEPS.map((x, i) => {
          const state = i === step ? "now" : i < reached || i < step ? "done" : "next";
          const can = i <= reached;
          return (
            <Fragment key={x.id}>
            <li className="flex shrink-0 items-center">
              <button
                type="button"
                disabled={!can}
                onClick={() => can && go(i)}
                aria-current={i === step ? "step" : undefined}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-medium ${
                  state === "now" ? "bg-ink text-bg" : state === "done" ? "bg-tint text-ink" : "text-ink-soft"
                } ${can ? "hover:text-ink" : "cursor-default"}`}
              >
                {state === "done" ? (
                  <Icon name="check" className="h-3.5 w-3.5" />
                ) : (
                  <span className="text-[12px] tabular-nums">{i + 1}</span>
                )}
                <span className={state === "now" ? "" : "lg:max-[1400px]:hidden"}>{x.label}</span>
              </button>
            </li>
            {i < STEPS.length - 1 && <li aria-hidden className="mx-1 h-px min-w-2 flex-1 bg-line max-lg:hidden" />}
            </Fragment>
          );
        })}
      </ol>

      <Card>
        <CardHead title={cur.label} sub={cur.sub} />
        {isReview ? (
          <div>
            <div className="border-b border-line p-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <p className="font-semibold">Project file {score.pct}% complete</p>
                <p className="text-ink-soft">
                  {score.done} of {score.total} items
                </p>
              </div>
              <Progress pct={score.pct} />
              {score.done < score.total && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold">What is still missing</summary>
                  <ul className="mt-2 space-y-1.5">
                    {list
                      .filter((c) => !c.done)
                      .map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-ink-soft">
                          <span>{c.label}</span>
                          <button type="button" onClick={() => go(SECTIONS.findIndex((x) => x.id === c.section))} className="text-xs font-semibold text-ink underline">
                            Add it
                          </button>
                        </li>
                      ))}
                  </ul>
                </details>
              )}
              <p className="mt-3 text-xs text-ink-soft">You can create the project now and finish the rest later. It stays on the project page as a checklist.</p>
            </div>
            {SECTIONS.map((sec, i) => (
              <section key={sec.id} className="border-b border-line last:border-b-0">
                <div className="flex items-center justify-between gap-3 px-5 pt-4">
                  <h3 className="font-display text-base font-extrabold">{sec.label}</h3>
                  <button type="button" onClick={() => go(i)} className="text-xs font-semibold underline">
                    Edit
                  </button>
                </div>
                <SectionView id={sec.id as SectionId} p={draftProject} warnDays={s.settings.warnDays} />
              </section>
            ))}
          </div>
        ) : (
          <div className="p-5">
            <SectionFields id={cur.id as SectionId} d={d} set={set} />
          </div>
        )}
        {problems.length > 0 && (
          <div role="alert" className="mx-5 mb-5 rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm">
            <p className="font-semibold">Before you go on</p>
            <ul className="mt-1 list-disc pl-5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg px-5 py-4">
          <div className="flex gap-2">
            {step > 0 && (
              <button type="button" onClick={() => go(step - 1)} className={btnLight}>
                Back
              </button>
            )}
            <Link href="/dashboard/projects" className={btnLight}>
              Cancel
            </Link>
          </div>
          {isReview ? (
            <button type="button" onClick={create} className={btnDark}>
              <Icon name="check" className="h-4 w-4" /> Create project
            </button>
          ) : (
            <button type="button" onClick={next} className={btnDark}>
              {step === STEPS.length - 2 ? "Review" : "Next"} <Icon name="arrow" className="h-4 w-4" />
            </button>
          )}
        </div>
      </Card>
    </>
  );
}
