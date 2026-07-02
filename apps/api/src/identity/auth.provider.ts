import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface ProviderAuthUser {
  authId: string;
  email: string;
  name: string | null;
}

@Injectable()
export class SupabaseAuthProvider {
  private readonly supabase: SupabaseClient;

  constructor(private readonly config: ConfigService) {
    this.supabase = createClient(
      this.config.getOrThrow<string>("SUPABASE_URL"),
      this.config.getOrThrow<string>("SUPABASE_SECRET_KEY"),
      { auth: { autoRefreshToken: false, persistSession: false } },
    );
  }

  async validateToken(accessToken: string): Promise<ProviderAuthUser> {
    const { data, error } = await this.supabase.auth.getUser(accessToken);
    if (error || !data.user) {
      throw new UnauthorizedException("Invalid or expired token");
    }
    const user = data.user;
    const name =
      (user.user_metadata?.name as string | undefined) ??
      (user.user_metadata?.full_name as string | undefined) ??
      null;
    return { authId: user.id, email: user.email ?? "", name };
  }
}
