import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Real accounts are on only where the host has been given both values. Without them the site is the demo alone. */
export const accountsOn = !!url && !!key;

/** The browser's connection. It holds only the publishable key: what a person can reach is decided by the database. */
export const supabase = () => createBrowserClient(url!, key!);
