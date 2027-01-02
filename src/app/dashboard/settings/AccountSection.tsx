"use client";

import Link from "next/link";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { signOutToAccount } from "@/lib/supabase/client";
import { SignatureEditor } from "@/components/app/SignatureCapture";
import { Avatar, btnLight, Card, CardHead } from "@/components/app/ui";
import { me } from "@/lib/data";
import { myRole } from "@/lib/roles";

export function AccountSection() {
  const s = useStore();

  const exportData = () => {
    // everything in this browser's workspace; the store's functions are left out automatically
    const url = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...s }, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `whscomply-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHead title="Your profile" />
        <div className="flex items-center gap-4 p-5">
          <Avatar initials={me.initials} tone={0} />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{me.name}</p>
            <p className="text-ink-soft">
              {myRole(s.members)} · {s.settings.user?.email ?? s.members.find((m) => m.name === me.name)?.email ?? s.settings.company.email}
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHead title="Your signature" sub="Wherever you sign, you can adopt it with one press instead of drawing it again." />
        <SignatureEditor signerKey="user" name={me.name} />
      </Card>

      <Card>
        <CardHead title="Your data" sub="A copy of your business's records, to keep or move elsewhere" />
        <div className="flex flex-wrap gap-3 p-5">
          <button type="button" onClick={exportData} className={btnLight}>
            <Icon name="download" className="h-4 w-4" /> Export everything as JSON
          </button>
        </div>
      </Card>

      {s.cloud && (
        <Card>
          <CardHead title="Delete your account" sub="Ask for your sign-in and its data to be removed" />
          <div className="p-5">
            <Link href="/delete-account" className={btnLight}>
              Delete my account
            </Link>
          </div>
        </Card>
      )}

      <Card>
        <CardHead title="Session" />
        <div className="p-5">
          <Link
            href="/login"
            onClick={(e) => {
              if (!s.cloud) return;
              e.preventDefault();
              void signOutToAccount();
            }}
            className={btnLight}
          >
            <Icon name="logout" className="h-4 w-4" /> Sign out
          </Link>
        </div>
      </Card>
    </div>
  );
}
