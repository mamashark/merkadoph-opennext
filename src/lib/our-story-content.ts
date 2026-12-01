/**
 * /our-story, Exhibit 2 (the tindahan). Titles and text are Kay's own words (2026-12-01, second version,
 * local/buhay-hotspots.md), verbatim: keep her punctuation, curly quotes and em dashes. No links were supplied.
 * Positions are percentages of the 768×1024 artwork (x from the left, y from the top).
 * `zoom` / `at` (optional) set the tour's view for a point: the flags are one point (the tour shows the whole sign row) and the sign's stop shows the whole sign. The three people's dots sit on the shoulder or chest, off the face; their tour views are centred a little higher so the face and the dot are both in frame.
 */
type Hotspot = { id: string; title: string; text: string; x: number; y: number; zoom?: number; at?: { x: number; y: number } };

export const OUR_STORY = {
	name: "Our story",
	metaTitle: "Our story: the Merkado PH Sari-Sari Store",
	metaDescription: "Meet the Merkado PH Sari-Sari Store: Tindero Pedro, Tindera Kay and Little Tindera, with the flags of the Philippines and Sweden.",
	/** The panel caption: the homepage greeting (home-content.ts about.greeting). */
	caption: { tl: "Mabuhay!", sv: "Välkommen", rest: "to Merkado PH." },
	listTitle: "In the picture",
	credit: "Illustration by Ate Ethel's Fond Memories",
	image: {
		src: "/our-story/tindahan.webp",
		width: 768,
		height: 1024,
		alt: "Illustration of the Merkado PH Sari-Sari Store. A man in a blue T-shirt stands at the left with his hand on a wooden chair. Behind the counter a woman in a yellow striped top and a girl in an orange top smile among shelves of snacks, sweets, drinks and rice. A red store sign has the flag of Sweden on its left and the flag of the Philippines on its right, and a broom leans against the shelves.",
	},
	hotspots: [
		{
			id: "pedro",
			title: "Tindero Pedro",
			text: "The ever-reliable Tindero Pedro, famously known for his “Sige, sige!” and “Wait lang!” He’s the man behind your favourite lumpia and halo-halo, always ready to lend a hand and serve you a little taste of home.",
			x: 20,
			y: 52,
			at: { x: 20, y: 46 },
		},
		{
			id: "kay",
			title: "Tindera Kay",
			text: "If you couldn't find Tindera Kay behind the counter, chances are she was somewhere at the back, in front of her computer. From managing the website and replying to your messages to sending emails and planning the next ganap, she kept things running behind the scenes.",
			x: 38.8,
			y: 55,
			at: { x: 39, y: 49 },
		},
		{
			id: "little-tindera",
			title: "Little Tindera",
			text: "Our youngest tindera, who grew up alongside Merkado PH, helping around the store whenever she could. Of course, Fridays and Saturdays wouldn't be complete without asking for some Filipino godis — one of the perks of being the tindera's daughter!",
			x: 57.5,
			y: 57.5,
			at: { x: 57.5, y: 51 },
		},
		{
			id: "candy-jars",
			title: "Candy Jars — Pabili Po!",
			text: "Ah, Snow Bear, Maxx, Hany, Choc Nut, White Rabbit and those colourful Frutos candies! These little jars bring back memories of childhood, when a few pesos could buy us a little piece of happiness from the neighbourhood sari-sari store.",
			x: 76,
			y: 54.5,
		},
		{
			id: "walis",
			title: "Walis Tingting",
			text: "Every Filipino household knows the legendary walis tingting — panglinis, at minsan, pamalo! Funny enough, we still find it more effective for certain cleaning tasks than Swedish floor brushes, and sometimes even the vacuum cleaner. Filipino ingenuity at its finest!",
			x: 87,
			y: 77,
		},
		{
			id: "sign",
			title: "Merkado PH Sari-Sari Store",
			text: "This sign once welcomed our sukis to our little corner of the Philippines at Torslanda Torg. Though our physical store has closed, the sign remains a symbol of where we began, the friendships we built and the memories we continue to carry.",
			x: 26.5,
			y: 11.9,
			zoom: 1.5,
			at: { x: 51, y: 13 },
		},
		{
			// One dot for both flags, on the Philippine flag (the right-hand one); the tour frames both.
			id: "flags",
			title: "Two Flags, Two Homes",
			text: "The Philippines — where our roots, flavours, traditions and stories come from. Sweden — our new home, where we planted those roots and built Merkado PH. Two countries, two homes, and one story woven together.",
			x: 82.7,
			y: 12.2,
			zoom: 1.15,
			at: { x: 50, y: 12 },
		},
	] satisfies Hotspot[],
} as const;
