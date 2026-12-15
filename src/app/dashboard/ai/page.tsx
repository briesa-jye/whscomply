import { redirect } from "next/navigation";

/** The AI toolkit now lives in Help. This keeps old links and bookmarks working. */
export default function Page() {
  redirect("/dashboard/help/ai-toolkit");
}
