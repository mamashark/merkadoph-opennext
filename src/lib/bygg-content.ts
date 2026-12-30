/**
 * Merkado Byggnadsavdelning (/bygg): the page from the old Shopify store (theme template page.building-page),
 * kept in Swedish (Kay, 2026-11-19). Photos and logos are in public/bygg/.
 * Copy tightened by Sol 2026-12-29; client claims confirmed by Tindero Pedro 2026-12-30 (STATUS Needs Kay 42c).
 * To change the page, edit this file.
 */
export const BYGG = {
	metaTitle: "Merkado Bygg- och Entreprenadtjänster i Västra Götaland",
	metaDescription: "Bygg- och entreprenadtjänster med takläggning som specialitet, för bostäder och kommersiella fastigheter i Västra Götaland.",
	hero: { src: "/bygg/hero.jpg", alt: "Röd fasad i falsad plåt ovanför ett rött tegeltak, mot blå himmel", width: 2000, height: 1333 },
	// Phone crop of the hero (centre 1000 px of the original, 420 × 560, WebP): a phone shows about a third of the wide photo, so it needs far fewer bytes (B73).
	heroMobile: { src: "/bygg/hero-mobile.webp" },
	logo: { vertical: "/bygg/logo-vertical.svg", horizontal: "/bygg/logo-horizontal.png" },
	slogan: "Din Byggare i Tiden!",
	intro:
		"Merkado PH utför bygg- och entreprenadarbeten, framför allt takläggning, för bostäder och kommersiella fastigheter i Västra Götaland.",
	partner: "I samarbete med A. R. Tak & Byggservice i Göteborg AB",
	servicesHeading: "Våra takläggningstjänster",
	services: [
		{
			slug: "takinstallation",
			title: "Takinstallation",
			text: "Vi installerar nya tak i tegel, plåt, bandtäckning eller papptak, anpassade efter kundens behov och byggnadens stil.",
			image: { src: "/bygg/takinstallation.jpg", alt: "Närbild på rader av röda takpannor", width: 2000, height: 1333 },
		},
		{
			slug: "takrenovering-och-reparation",
			title: "Takrenovering & reparation",
			text: "Vi renoverar och reparerar tak. Arbetet omfattar läckagekontroll, byte av skadade takpannor och förstärkning av takkonstruktionen.",
			image: { src: "/bygg/takrenovering.jpg", alt: "En takläggare med hjälm skruvar fast takpannor på läkten med en skruvdragare", width: 2000, height: 1355 },
		},
		{
			slug: "takunderhall",
			title: "Takunderhåll",
			text: "Regelbundet underhåll förlänger takets livslängd och minskar risken för dyra skador. Vi rengör tak, tar bort mossa och inspekterar.",
			image: { src: "/bygg/takunderhall.jpg", alt: "Flygfoto över en lång byggnad vars tak är öppnat ner till takstolarna under renovering", width: 2000, height: 1125 },
		},
		{
			slug: "solpaneler",
			title: "Solpaneler",
			text: "Vi samarbetar med några solcellsleverantörer och monterar panelerna.",
			image: { src: "/bygg/solpaneler.jpg", alt: "Svarta solpaneler monterade på ett rött tegeltak, sett ovanifrån", width: 2000, height: 1125 },
		},
	],
	whyHeading: "Varför välja Merkado PH?",
	reasons: [
		{ title: "20 års erfarenhet", text: "Vi har 20 års erfarenhet av takläggning och anpassar arbetet efter klimatet i Västra Götaland." },
		{ title: "Material", text: "Vi använder material som är klassat och märkt för sitt ändamål, till exempel takpapp av klass YEP 2500 och CE-märkta produkter." },
		{ title: "Yrkesarbetare", text: "Våra yrkesarbetare är utbildade i takläggning med takpannor, plåtslageri, taksvetsning, heta arbeten och ställningsbyggande." },
		{ title: "Egen byggnadsställning", text: "Vi har cirka 3 000 meter egen ställning och bygger den själva upp till 9 meter." },
	],
	cta: {
		heading: "Berätta vad du behöver hjälp med",
		text: "Kontakta oss om ditt takprojekt. Konsultationen är kostnadsfri inom Göteborg med omnejd.",
		phone: { label: "+46 70 432 60 21", href: "tel:+46704326021" },
		email: "bygg@merkadoph.se",
		formLead: "Du kan också fylla i formuläret nedan.",
		image: { src: "/bygg/kontakt.jpg", alt: "", width: 808, height: 540 },
	},
	footerTitle: "Merkado PH Bygg- och Entreprenadtjänster",
} as const;
