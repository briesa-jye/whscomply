"use client";

import { setThemePref, useThemePref } from "../Theme";
import { Card, CardHead, Segmented } from "./ui";

/** The light, dark or system choice. Shared by the dashboard and portal settings. Saved on this device. */
export function AppearanceCard({ className = "" }: { className?: string }) {
  const theme = useThemePref();
  return (
    <Card className={className}>
      <CardHead title="Appearance" sub="Light or dark. Saved on this device." />
      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-sm font-semibold">Theme</p>
          <p className="text-sm text-ink-soft">System follows your device&rsquo;s light or dark setting. Printing is always light.</p>
        </div>
        <Segmented
          label="Theme"
          value={theme}
          onChange={setThemePref}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "System" },
          ]}
        />
      </div>
    </Card>
  );
}
