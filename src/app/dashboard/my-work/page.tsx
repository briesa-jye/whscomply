"use client";

import { MyWork } from "@/components/app/MyWork";
import { PageHeading } from "@/components/app/ui";
import { me } from "@/lib/data";

export default function MyWorkPage() {
  return (
    <>
      <PageHeading title="My work" sub="Everything given to you by name, across every project: programme tasks, defects, actions, RFIs to answer and submittals to review or send." />
      <MyWork names={[me.name]} title="Assigned to you" />
    </>
  );
}
