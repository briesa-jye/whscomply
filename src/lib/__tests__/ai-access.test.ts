import { afterEach, describe, expect, it, vi } from "vitest";
import { guard } from "../ai-server";

const ask = (headers: Record<string, string> = {}) => new Request("https://example.test/api/ai", { method: "POST", headers });

afterEach(() => vi.unstubAllEnvs());

describe("who may use the AI tools", () => {
  it("turns away a caller with no sign-in once real accounts are on", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test");
    const res = await guard(ask());
    expect(res?.status).toBe(503);
  });
  it("lets the demo-only site through, which has no accounts to check", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(await guard(ask())).toBeNull();
  });
});
