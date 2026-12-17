import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { Markdown } from "@/components/app/Markdown";
import { FOLLOW_ON, HELP, helpById, neighbours, outline, readMinutes } from "@/lib/help";
import { visualsFor } from "@/lib/help-visuals";
import { Walkthrough } from "../Walkthrough";

export function generateStaticParams() {
  // the AI toolkit has a page of its own at help/ai-toolkit
  return HELP.filter((a) => a.id !== "ai-toolkit").map((a) => ({ article: a.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ article: string }>;
}): Promise<Metadata> {
  const { article } = await params;
  return { title: helpById(article)?.title ?? "Help" };
}

export default async function Page({
  params,
}: {
  params: Promise<{ article: string }>;
}) {
  const { article } = await params;
  const a = helpById(article);
  if (!a) notFound();
  const related = HELP.filter(
    (x) => x.category === a.category && x.id !== a.id,
  );
  const steps = visualsFor(a.id);
  // with pictures up top the written guide is folded away, so it needs no contents list
  const toc = steps.length ? [] : outline(a.body);
  const { prev, next } = neighbours(a.id);
  const onward = (FOLLOW_ON[a.id] ?? []).flatMap((id) => {
    const g = helpById(id);
    return g ? [{ id: g.id, title: g.title }] : [];
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <article className={`min-w-0 ${steps.length ? "max-w-4xl" : "max-w-2xl"}`}>
        <Link
          href="/dashboard/help"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> Help
        </Link>
        <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
          {a.category}
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {a.title}
        </h1>
        <p className="mt-2 text-ink-soft">{a.summary}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {a.open && !steps.length && (
            <Link
              href={a.open.href}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-bg hover:bg-ink/85"
            >
              {a.open.label} <Icon name="arrow" className="h-4 w-4" />
            </Link>
          )}
          {!steps.length && <span className="text-xs font-semibold text-ink-soft">{readMinutes(a.body)} min read</span>}
        </div>

        {toc.length > 2 && (
          <nav aria-label="On this page" className="mt-6 rounded-2xl border border-line bg-surface p-4 lg:hidden">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">On this page</p>
            <ul className="mt-2 space-y-1">
              {toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="block rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-tint">
                    {t.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {steps.length ? (
          <>
            <div className="mt-2">
              <Walkthrough key={a.id} steps={steps} open={a.open} next={onward} />
            </div>
            <details className="group mt-8 rounded-2xl border border-line bg-surface">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold">
                Read the full guide ({readMinutes(a.body)} min)
                <span aria-hidden="true" className="font-mono text-lg transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="border-t border-line p-5 sm:p-7">
                <Markdown text={a.body} anchors />
              </div>
            </details>
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-7">
            <Markdown text={a.body} anchors />
          </div>
        )}

        {(prev || next) && (
          <nav aria-label="More guides" className="mt-6 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link href={`/dashboard/help/${prev.id}`} className="rounded-2xl border border-line bg-surface p-4 hover:border-ink">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">Previous</span>
                <span className="mt-1 block text-sm font-bold">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/dashboard/help/${next.id}`} className="rounded-2xl border border-line bg-surface p-4 text-right hover:border-ink">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-soft">Next</span>
                <span className="mt-1 block text-sm font-bold">{next.title}</span>
              </Link>
            )}
          </nav>
        )}
      </article>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start lg:pt-10">
        {toc.length > 2 && (
          <nav aria-label="On this page" className="hidden rounded-2xl border border-line bg-surface p-4 lg:block">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">On this page</p>
            <ul className="mt-2 space-y-1">
              {toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="block rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-tint">
                    {t.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {related.length > 0 && (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">
              More in {a.category}
            </p>
            <ul className="mt-2 space-y-1">
              {related.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/dashboard/help/${r.id}`}
                    className="block rounded-lg px-2 py-1.5 text-sm font-semibold hover:bg-tint"
                  >
                    {r.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-sm font-bold">Still stuck?</p>
          <p className="mt-1 text-[13px] text-ink-soft">
            Ask Assistance in plain words.
          </p>
          <Link
            href="/dashboard/assistant"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-2"
          >
            <Icon name="sparkle" className="h-4 w-4" /> Ask Assistance
          </Link>
        </div>
      </aside>
    </div>
  );
}
