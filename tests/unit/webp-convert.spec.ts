import { test, expect } from "@playwright/test";
import { CONVERT_MAX_HEIGHT, CONVERT_MAX_WIDTH, describe as describeConverted, fitWithin, formatSize, webpName } from "../../src/lib/webp-convert";

/* Media upload conversion: the pure parts (names, sizes, the resize box). The canvas part needs a browser. */

test.describe("webpName", () => {
	test("swaps the extension for .webp", () => {
		expect(webpName("IMG_1234.JPG")).toBe("IMG_1234.webp");
		expect(webpName("night.market.png")).toBe("night.market.webp");
		expect(webpName("noext")).toBe("noext.webp");
		expect(webpName(".png")).toBe("image.webp");
	});
});

test.describe("fitWithin", () => {
	test("caps the width at 1200 and keeps the shape", () => {
		expect(fitWithin(4032, 3024)).toEqual({ width: 1200, height: 900 });
	});
	test("caps very tall images at 2400 high", () => {
		const r = fitWithin(1000, 20000);
		expect(r.height).toBe(CONVERT_MAX_HEIGHT);
		expect(r.width).toBe(120);
	});
	test("never enlarges", () => {
		expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
		expect(fitWithin(CONVERT_MAX_WIDTH, CONVERT_MAX_HEIGHT)).toEqual({ width: 1200, height: 2400 });
	});
});

test.describe("describe / formatSize", () => {
	test("shows before and after", () => {
		const file = { name: "IMG_1234.webp", size: 198 * 1024 } as File;
		expect(describeConverted({ file, from: { name: "IMG_1234.JPG", size: 1.7 * 1024 * 1024 }, converted: true })).toBe("IMG_1234.JPG 1.7 MB → IMG_1234.webp 198 KB");
		expect(describeConverted({ file, from: { name: "IMG_1234.webp", size: file.size }, converted: false })).toBe("IMG_1234.webp 198 KB (already WebP)");
	});
	test("tiny files show 1 KB, not 0", () => {
		expect(formatSize(10)).toBe("1 KB");
	});
});
