import { defineConfig } from "@playwright/test";

/**
 * Unit tests for pure modules (no browser, no server, no network): `npm run test:unit`.
 * They use Playwright's runner (already a dev dependency) so no new test package is needed. Only modules without
 * `server-only` or DOM imports can be tested here.
 */
export default defineConfig({
	testDir: "./tests/unit",
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: "list",
});
