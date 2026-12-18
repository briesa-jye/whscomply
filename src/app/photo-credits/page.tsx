import type { Metadata } from "next";
import { PageHeader } from "@/components/Sections";
import { PHOTO_CREDITS } from "@/lib/photo-credits";

export const metadata: Metadata = {
  title: "Photo credits",
  robots: { index: false, follow: true },
};

export default function PhotoCredits() {
  return (
    <>
      <PageHeader eyebrow="Credits" title="Photo credits">
        Photographs on this site are from Wikimedia Commons, used under the
        licences shown.
      </PageHeader>
      <ul className="mx-auto mt-12 max-w-3xl divide-y divide-line border-y border-line px-5 sm:px-0">
        {PHOTO_CREDITS.map(([slot, title, author, licence, url]) => (
          <li key={slot} className="py-4 text-sm">
            <p className="font-semibold">{title}</p>
            <p className="text-ink-soft">
              {author} · {licence} ·{" "}
              <a href={url} className="underline" rel="noopener noreferrer">
                Source
              </a>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
