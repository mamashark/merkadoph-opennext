/**
 * Merkado Byggnadsavdelning (/bygg): the page from the old Shopify store (theme template page.building-page),
 * kept in Swedish with its original wording (Kay, 2026-11-19). Photos and logos are in public/bygg/.
 * Copy tightened by Sol 2026-12-29 (plain wording; client claims kept, see STATUS Needs Kay 42c).
 * To change the page, edit this file.
 */
export const BYGG = {
	metaTitle: "Merkado Bygg- och Entreprenadtjänster i Västra Götaland",
	metaDescription: "Bygg- och entreprenadtjänster med takläggning som specialitet, för bostäder och kommersiella fastigheter i Västra Götaland.",
	hero: { src: "/bygg/hero.jpg", alt: "Röd fasad i falsad plåt ovanför ett rött tegeltak, mot blå himmel", width: 2000, height: 1333 },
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
			title: "Takrenovering & Reparation",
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
		{ title: "Lokal erfarenhet", text: "Vi har lång erfarenhet av takläggning i Västra Götaland och anpassar arbetet efter regionens klimat." },
		{ title: "Material", text: "Vi arbetar bara med hållbara och certifierade material." },
		{ title: "Yrkesarbetare", text: "Våra yrkesarbetare är utbildade och har erfarenhet av tak- och fasadarbeten." },
		{ title: "Kundens behov", text: "Vi utgår från vad kunden behöver." },
		{ title: "Egen byggnadsställning", text: "Vi bygger själva ställning upp till 9 meter." },
	],
	cta: {
		heading: "Berätta vad du behöver hjälp med",
		text: "Kontakta oss om ditt takprojekt i Västra Götaland. Konsultationen är kostnadsfri.",
		phone: { label: "+46 70 432 60 21", href: "tel:+46704326021" },
		email: "bygg@merkadoph.se",
		formLead: "Du kan också fylla i formuläret nedan.",
		image: { src: "/bygg/kontakt.jpg", alt: "", width: 808, height: 540 },
	},
	footerTitle: "Merkado PH Bygg- och Entreprenadtjänster",
} as const;
