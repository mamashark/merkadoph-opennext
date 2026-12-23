import { test, expect } from "@playwright/test";
import { undescribedImages } from "../../src/lib/markdown-images";

/* The admin editor's warning for photos without a description (B71 follow-up, WCAG 1.1.1). */

const URL = "https://media.example.se/blogs/shopify/post";

test("finds photos with an empty or blank description", () => {
	const md = `Intro\n\n![](${URL}/img-0403.jpg)\n\n![   ](${URL}/img-0402.jpg)\n\nText`;
	expect(undescribedImages(md)).toEqual(["img-0403.jpg", "img-0402.jpg"]);
});

test("ignores photos that have a description", () => {
	expect(undescribedImages(`![Volunteers serving lumpia](${URL}/a.jpg)\n\n![x](${URL}/b.jpg)`)).toEqual([]);
	expect(undescribedImages("No images here, just [a link](https://example.se) and ![] text.")).toEqual([]);
});

test("handles titles, angle brackets, query strings and encoded names", () => {
	expect(undescribedImages(`![](${URL}/a.jpg "A title")`)).toEqual(["a.jpg"]);
	expect(undescribedImages(`![](<${URL}/my photo.jpg>)`)).toEqual(["my photo.jpg"]);
	expect(undescribedImages(`![](${URL}/b.webp?v=2#top)`)).toEqual(["b.webp"]);
	expect(undescribedImages(`![](${URL}/kaf%C3%A9.jpg)`)).toEqual(["kafé.jpg"]);
	expect(undescribedImages(`![](${URL}/bad%E0%A4%A.jpg)`)).toEqual(["bad%E0%A4%A.jpg"]);
});

test("finds reference-style images by their label", () => {
	expect(undescribedImages(`![][cover]\n\n[cover]: ${URL}/c.jpg`)).toEqual(["cover"]);
	expect(undescribedImages(`![A cover][cover]\n\n[cover]: ${URL}/c.jpg`)).toEqual([]);
});

test("skips images written inside code", () => {
	const md = `Use \`![](photo.jpg)\` for a photo.\n\n\`\`\`md\n![](inside-fence.jpg)\n\`\`\`\n\n![](${URL}/real.jpg)`;
	expect(undescribedImages(md)).toEqual(["real.jpg"]);
	expect(undescribedImages("```\n![](unclosed-fence.jpg)")).toEqual([]);
});

test("keeps the order and counts repeats", () => {
	expect(undescribedImages(`![](${URL}/a.jpg) ![ok](${URL}/b.jpg) ![](${URL}/a.jpg)`)).toEqual(["a.jpg", "a.jpg"]);
});
