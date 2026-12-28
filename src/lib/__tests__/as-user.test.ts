import { describe, expect, it } from "vitest";
import { asUser } from "../supabase/as-user";

describe("a server connection for a signed-in person", () => {
  it("sends their token once, both when checking who they are and when reading records", async () => {
    const sent: (string | null)[] = [];
    const send: typeof fetch = async (_, init) => {
      sent.push(new Headers(init?.headers).get("authorization"));
      return new Response("[]", { headers: { "content-type": "application/json" } });
    };
    const db = asUser("https://example.supabase.co", "public-key", "TOKEN", send);
    await db.auth.getUser("TOKEN");
    await db.from("memberships").select("org_id");
    expect(sent).toEqual(["Bearer TOKEN", "Bearer TOKEN"]);
  });
});
