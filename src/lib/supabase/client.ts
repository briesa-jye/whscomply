import { createBrowserClient } from "@supabase/ssr";
import { forgetCachedFiles } from "../files";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Real accounts are on only where the host has been given both values. Without them the site is the demo alone. */
export const accountsOn = !!url && !!key;

/** The browser's connection. It holds only the publishable key: what a person can reach is decided by the database. */
export const supabase = () => createBrowserClient(url!, key!);

/** Sign out and leave the company workspace, on a fresh page so none of it stays in memory. */
export async function signOutToAccount() {
  await supabase().auth.signOut();
  await forgetCachedFiles().catch(() => {});
  // a full load on purpose: it drops the company data held in memory
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/account");
}
