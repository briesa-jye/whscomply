"use client";

import { Icon } from "@/components/Icons";
import { btnLight } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { download, fileSafe } from "@/lib/iso/markdown";
import { reportCsv, reportHtml, type Report } from "@/lib/reports";

/** Opens a report on its own clean page and prints it, so the PDF never carries the app's menus or panels. */
export function printReport(report: Report) {
  const html = reportHtml(report, fmtDate(todayISO()));
  // the iPhone and iPad app prints the page itself, because it has no second window
  const native = (window as unknown as { printHtml?: (h: string) => void }).printHtml;
  if (native) return native(html);
  const w = window.open("", "_blank");
  // no window (a blocker, or an older app): print this page instead
  if (!w) return window.print();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

/** CSV and PDF buttons for any list. `build` runs only when one is pressed, so the list is as it stands at that moment. */
export function ExportButtons({ build, name, disabled }: { build: () => Report; name: string; disabled?: boolean }) {
  return (
    <span className="flex gap-2 print:hidden">
      <button type="button" disabled={disabled} onClick={() => download(`${fileSafe(name)}-${todayISO()}.csv`, "text/csv", reportCsv(build()))} className={`${btnLight} disabled:opacity-50`}>
        <Icon name="download" className="h-4 w-4" /> CSV
      </button>
      <button type="button" disabled={disabled} onClick={() => printReport(build())} className={`${btnLight} disabled:opacity-50`}>
        <Icon name="file" className="h-4 w-4" /> PDF
      </button>
    </span>
  );
}
