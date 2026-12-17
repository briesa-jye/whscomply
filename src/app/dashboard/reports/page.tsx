"use client";

import { useState } from "react";
import { PageHeading, TabBar } from "@/components/app/ui";
import { Generator } from "./Generator";
import { Performance } from "./Performance";

const TABS = ["Build a report", "Safety performance"] as const;

export default function ReportsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Build a report");
  return (
    <>
      <PageHeading
        title="Reports"
        sub="Build a report for any week, month, quarter or year, or between two dates, and choose what goes in it."
      />
      <TabBar label="Reports" value={tab} options={[...TABS]} onChange={setTab} />
      {tab === "Build a report" ? <Generator /> : <Performance />}
    </>
  );
}
