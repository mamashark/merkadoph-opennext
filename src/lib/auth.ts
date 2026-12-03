import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { checkSession, hasAuthenticator, type CheckedSession } from "@/lib/supabase/session-check";
import { isAdmin } from "@/lib/auth-shared";

export { ADMIN_ROLE, isAdmin } from "@/lib/auth-shared";

export type SessionUser = {
	id: string;
	email: string;
	name: string;
	role: string;
};

function toSessionUser(user: User): SessionUser {
	const email = user.email ?? "";
	return {
		id: user.id,
		email,
		name: (user.user_metadata?.full_name as string | undefined) || email.split("@")[0],
		role: (user.app_metadata?.role as string | undefined) ?? "user",
	};
}

/** The current session (cache() only works while rendering, not in Server Actions). */
const getCheckedSession = cache(async () => checkSession(await createClient()));

/** Verified current user (validated against Supabase Auth, not just the cookie). */
export async function getCurrentUser(): Promise<User | null> {
	return (await getCheckedSession())?.user ?? null;
}

type MfaState = { enrolled: boolean; pending: boolean };

const mfaStateOf = (session: CheckedSession): MfaState => {
	const enrolled = hasAuthenticator(session.user);
	return { enrolled, pending: enrolled && !session.passedMfa };
};

/**
 * MFA state of the current session (security.md §1.4). `pending` = the user has a verified
 * authenticator but this session hasn't passed the second step yet.
 */
export async function getMfaState(): Promise<MfaState> {
	const session = await getCheckedSession();
	return session ? mfaStateOf(session) : { enrolled: false, pending: false };
}

/**
 * Gate for every admin page and Server Action. The proxy already redirects anonymous
 * visitors, but actions can be invoked directly, so each one must call this too.
 * Two-step login is required for every admin (Kay, 2026-11-20): an admin with an authenticator must pass
 * the second step (aal2) first, and an admin without one can only open the Security page to add it
 * (`allowMfaSetup`: the admin layout, the Security page and its enrolment actions).
 */
export async function requireAdmin(opts: { allowMfaSetup?: boolean } = {}): Promise<SessionUser> {
	const session = await getCheckedSession();
	if (!session) redirect("/login");
	const { user } = session;
	if (!isAdmin(user)) redirect("/login?error=forbidden");
	const mfa = mfaStateOf(session);
	if (mfa.pending) redirect("/login/mfa");
	if (!mfa.enrolled && !opts.allowMfaSetup) redirect("/admin/security?setup=required");
	return toSessionUser(user);
}
