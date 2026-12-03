import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export type CheckedSession = {
	/** Validated by Supabase Auth, including the list of authenticators. */
	user: User;
	passedMfa: boolean;
	/** How and when this session signed in (the token's amr claim). */
	methods: { method: string; timestamp: number }[];
};

/**
 * The current session: the user as Supabase Auth reports it, plus the claims of the same access token.
 * Use this for every decision that needs the user and the two-factor state.
 */
export async function checkSession(supabase: Pick<SupabaseClient, "auth">): Promise<CheckedSession | null> {
	const { data: stored } = await supabase.auth.getSession();
	const token = stored.session?.access_token;
	if (!token) return null;
	const { data, error } = await supabase.auth.getUser(token);
	if (error || !data.user) return null;
	// Safe to read without checking the signature here: Supabase just accepted this exact token.
	const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { aal?: string; amr?: unknown };
	const amr = Array.isArray(claims.amr) ? claims.amr : [];
	return {
		user: data.user,
		passedMfa: claims.aal === "aal2",
		methods: amr.filter((m): m is { method: string; timestamp: number } => typeof m?.method === "string" && typeof m?.timestamp === "number"),
	};
}

export const hasAuthenticator = (user: User) => !!user.factors?.some((f) => f.status === "verified");
