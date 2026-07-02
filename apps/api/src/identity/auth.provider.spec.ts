import { UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { SupabaseAuthProvider } from "./auth.provider";

function makeProvider(getUser: ReturnType<typeof vi.fn>) {
  const config = {
    getOrThrow: (key: string) =>
      ({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "secret" })[key],
  } as unknown as ConfigService;
  const provider = new SupabaseAuthProvider(config);
  // Replace the internal supabase client with a stub.
  (provider as unknown as { supabase: { auth: { getUser: typeof getUser } } }).supabase = {
    auth: { getUser },
  };
  return provider;
}

describe("SupabaseAuthProvider", () => {
  it("maps a valid Supabase user to ProviderAuthUser", async () => {
    const getUser = vi.fn().mockResolvedValue({
      data: {
        user: { id: "auth-123", email: "a@b.com", user_metadata: { name: "Ala" } },
      },
      error: null,
    });
    const provider = makeProvider(getUser);
    const result = await provider.validateToken("token");
    expect(result).toEqual({ authId: "auth-123", email: "a@b.com", name: "Ala" });
    expect(getUser).toHaveBeenCalledWith("token");
  });

  it("throws UnauthorizedException when Supabase returns an error", async () => {
    const provider = makeProvider(
      vi.fn().mockResolvedValue({ data: { user: null }, error: { message: "bad" } }),
    );
    await expect(provider.validateToken("token")).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
