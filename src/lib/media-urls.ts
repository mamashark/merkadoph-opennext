/**
 * Media library URL rules, without imports, so they are unit-tested on their own (tests/unit/media-urls.spec.ts).
 * src/lib/content-server.ts builds them with MEDIA_URL and SUPABASE_URL; the Markdown renderer uses the kwento check.
 *
 * Since 2026-11-27 the library lives in Cloudflare R2 at MEDIA_URL (`<MEDIA_URL>/<bucket>/<path>`); before that it was
 * Supabase Storage (`<SUPABASE_URL>/storage/v1/object/public/<bucket>/<path>`). Old URLs are still accepted (an admin
 * form opened before the move) and stored in the new form, see `toMediaUrl`.
 */

export const LEGACY_PATH = "/storage/v1/object/public/";

/** A hostname compared the way a browser resolves it: lowercase, without the trailing root dot. */
const host = (hostname: string) => hostname.toLowerCase().replace(/\.$/, "");

export function mediaUrlRules(mediaUrl: string, supabaseUrl: string) {
	const MEDIA_ORIGIN = new URL(mediaUrl).origin;
	const LEGACY_ORIGIN = new URL(supabaseUrl).origin;
	const MEDIA_HOST = host(new URL(mediaUrl).hostname);
	const LEGACY_HOST = host(new URL(supabaseUrl).hostname);

	/** The R2 form of a media URL: legacy Supabase public URLs are moved to MEDIA_URL with the same `<bucket>/<path>`. */
	function toMediaUrl(u: URL): string {
		if (u.origin === LEGACY_ORIGIN && u.pathname.startsWith(LEGACY_PATH)) return `${MEDIA_ORIGIN}/${u.pathname.slice(LEGACY_PATH.length)}${u.search}`;
		return `${u.origin}${u.pathname}${u.search}`;
	}

	/**
	 * True for a public file in our media library. Parsed, not prefix-matched (Sig F4): our origin, a path below the
	 * root, and no path tricks (`..`, encoded dots/slashes, backslashes, whitespace) that could point elsewhere.
	 */
	function isMediaUrl(value: string): boolean {
		if (!value || value.length > 1000 || /[\s\\]|\.\.|%2e|%2f|%5c/i.test(value)) return false;
		try {
			const u = new URL(value);
			if (u.username || u.password) return false;
			if (u.origin === MEDIA_ORIGIN) return u.pathname.length > 1;
			return u.origin === LEGACY_ORIGIN && u.pathname.startsWith(LEGACY_PATH) && u.pathname.length > LEGACY_PATH.length;
		} catch {
			return false;
		}
	}

	/**
	 * Kwentong Sari-Sari photos (`<MEDIA_URL>/kwento/…`) belong to one story and are deleted when it is withdrawn, with
	 * a one-day cache instead of a year (Sig M4). Other content must never point at them: a withdrawn story would break
	 * the post, and the photo couldn't reliably leave the caches.
	 * Matched on the host, not the origin (Sig S1): any scheme (http too), any case, with or without the trailing dot,
	 * and the legacy Supabase form of the same path. Protocol-relative values (`//host/…`) count as https.
	 */
	function isKwentoMediaUrl(value: string): boolean {
		const v = value.trim();
		// Sig R1: parsed both on its own and against a base. With a base, "https:media…/kwento/…", "https:/media…" and
		// "https:\\media…" read as relative paths, but on their own they are absolute URLs on our media host.
		const parsed: URL[] = [];
		for (const parse of [() => new URL(v), () => new URL(v, "https://relative.invalid")]) {
			try {
				parsed.push(parse());
			} catch {
				// Not a URL this way; the other parse decides.
			}
		}
		try {
			return parsed.some(isKwentoUrl);
		} catch {
			// Unparseable path (a bad % escape): refuse it if it mentions kwento at all.
			return /kwento/i.test(v);
		}
	}

	function isKwentoUrl(u: URL): boolean {
		let path = decodeURIComponent(u.pathname).replace(/\\/g, "/");
		const h = host(u.hostname);
		if (h === LEGACY_HOST && path.startsWith(LEGACY_PATH)) path = `/${path.slice(LEGACY_PATH.length)}`;
		else if (h !== MEDIA_HOST) return false;
		return /^\/+kwento(\/|$)/i.test(path);
	}

	/** A media library URL other content may use: our media library, but never a kwento photo, also after normalising (Sig S1). */
	const isSharedMediaUrl = (value: string) => {
		if (!isMediaUrl(value) || isKwentoMediaUrl(value)) return false;
		try {
			return !isKwentoMediaUrl(toMediaUrl(new URL(value)));
		} catch {
			return false;
		}
	};

	return { toMediaUrl, isMediaUrl, isKwentoMediaUrl, isSharedMediaUrl };
}

/**
 * Every URL-looking value in a Markdown body (inline and reference links and images, autolinks, bare URLs), after
 * undoing the escapes Markdown resolves in link destinations (backslash escapes and numeric character references, plus
 * the few named ones that spell URL punctuation). Best effort for a clear save error (Sig S1); the renderer checks the
 * parsed values as well.
 */
export function markdownUrls(markdown: string): string[] {
	const named: Record<string, string> = { sol: "/", colon: ":", period: ".", amp: "&", lowbar: "_", hyphen: "-", dash: "-", num: "#", quest: "?", percnt: "%" };
	const text = markdown
		.replace(/\\([!-/:-@[-`{-~])/g, "$1")
		.replace(/&#(\d{1,7});/g, (_, d: string) => safeChar(Number(d)))
		.replace(/&#x([0-9a-f]{1,6});/gi, (_, h: string) => safeChar(parseInt(h, 16)))
		.replace(/&([a-z]+);/gi, (m, n: string) => named[n.toLowerCase()] ?? m);
	return [...text.matchAll(/(?:[a-z][a-z0-9+.-]*:\/\/|\/\/|https?:)[^\s<>()"'`\]]+/gi)].map((m) => m[0]);
}

const safeChar = (code: number) => {
	try {
		return String.fromCodePoint(code);
	} catch {
		return "";
	}
};
