import type { LegalPageId, SeoSettings } from "@/lib/site-settings";

/**
 * The legal texts shown on /privacy, /terms and /cookies until an admin saves their own version in
 * Admin → SEO → Legal pages. Rewritten 2026-11-20 and again 2026-11-24 (B4; Kay confirmed retention, Supabase EU, no analytics, no old shop data) for the site as it is now: a content, events and portfolio site with contact forms,
 * a staff-only admin and no shop (local/guidelines.md section 5). They describe what the code actually does (contact form → Supabase,
 * reCAPTCHA loaded only when a form is used, logs kept 180 days, messages 24 months, no marketing cookies). 2026-11-26 (Kay): cookieless Cloudflare Web Analytics added (token in Admin → SEO); GA was considered and dropped.
 * 2026-12-29 (Kay): Google Analytics 4 and Hotjar through Google Tag Manager, only after consent (banner, src/lib/consent.ts).
 * 2026-12-02 (Kay): Kwentong Sari-Sari section (Dana, local/kwento-privacy-review.md) and processors: Cloudflare R2 media, GitHub backup.
 * Not legal advice: Kay reviews them before launch. If the site changes (analytics, newsletter, a shop), update these.
 * Placeholders are still supported, but these texts now contain the business details (name, org. no., address, email) as literal text,
 * so changing them in Admin → SEO does NOT update the legal pages. Edit this file (or the saved version in Admin → SEO → Legal pages).
 * Placeholders: {{business}}, {{legal_name}}, {{email}}, {{phone}}, {{address}}.
 */
const TEMPLATES: Record<LegalPageId, string> = {
	privacy: `*Last updated: 29 December 2026*

This policy explains how Merkado PH handles personal data when you visit merkadoph.se, read our stories, events and community projects, send us a message or ask for a quote or booking, or appear in photos from our events. We follow the EU General Data Protection Regulation (GDPR).

## Who is responsible

**Merkado PH** (org. no. 559467-0811), Kålsereds byväg 14A, 423 59 Torslanda, Sweden, is the data controller for this website.
Contact: [hello@merkadoph.se](mailto:hello@merkadoph.se)

## What this website is

merkadoph.se is a website about Filipino culture and community in Sweden: blog stories, events, community projects, notices, a portfolio and our services. There is no shop on this website and visitors can't create an account or buy anything here. The only forms are the contact and booking forms. Staff sign in to a private admin area to manage the content.

## What we collect and why

| When | What | Why (legal basis) | How long |
|---|---|---|---|
| You use a contact, quote or booking form (questions, quotes for Merkado Byggnadsavdelning or Merkado PH Digital, Tahooo Corner bookings) | Name, email, phone (optional), topic and your message | To answer you and, if you ask, prepare a quote or booking (legitimate interest; steps before an agreement) | Deleted automatically after 24 months |
| You email us, or we reply by email | Your email address and what you write | To answer and follow up | As long as we need it for your matter |
| A quote or booking becomes an agreement | Contact details and what was agreed | To carry out the agreement (contract) and keep the accounts (legal obligation) | Accounting records for 7 years (Swedish Bookkeeping Act) |
| A form is sent too fast, too often or fails the spam check | Your IP address, browser type and the time, and the email address you typed if you filled it in | To protect the forms against spam and abuse (legitimate interest) | Deleted automatically after 180 days |
| You visit the website | IP address and technical data about your browser, handled by our hosting provider | To deliver the website and keep it secure (legitimate interest) | We don't keep visitor IP addresses ourselves |
| You open a page that has moved | A visit counter for the old address only, with no personal data | To keep old links working and see which ones are still used (legitimate interest) | While the redirect exists |
| You open a preview link we sent you | A preview cookie (see the [cookie policy](/cookies)) | To show you the site before it is public (legitimate interest) | 30 days |
| Our staff sign in to the admin area | Work email, sign-in session, and a log of admin changes and security events with IP address and browser type | To keep the website and its content secure (legitimate interest) | Logs are deleted after 180 days; the account stays while the person works with us |
| You visit the website (statistics) | The page you open, the site that linked you here, your browser and device type, your country, and how fast the page loaded. No cookies, no visitor ID and no fingerprinting; your IP address is used only to work out the country and isn't stored | To count visits and see which pages people read, so we can improve the website (legitimate interest) | Kept by Cloudflare as anonymous statistics only |
| You click "Allow statistics" in the cookie banner | Google Analytics: the pages you open, what you click on (for example a contact form being sent, with no form contents), which version of a page section you were shown, the site that linked you here, your browser, device type and approximate location, and a random ID in a cookie that recognises your browser on later visits. Hotjar: clicks, taps, scrolling and mouse movement on our pages, recordings of visits with everything typed into forms hidden, and your answers if you fill in a short survey | To understand how people use the website and improve it (your consent, which you can withdraw at any time) | Google Analytics: 14 months. Hotjar: 12 months |

For basic statistics we use **Cloudflare Web Analytics**, which doesn't use cookies or recognise you between visits. Only if you click **Allow statistics** in the cookie banner do we also load **Google Analytics** and **Hotjar** (through Google Tag Manager). If you click **No thanks**, or make no choice, nothing from Google Analytics, Google Tag Manager or Hotjar loads. You can change your choice at any time under **Cookie settings** at the bottom of every page; withdrawing deletes their cookies from your browser. If you click Allow statistics, we may also show some visitors a slightly different version of a page section to see which one works better (an A/B test). Which version you see is remembered in your browser, and we compare how many people in each group contact us. Nothing you type is used for this. Statistics already collected stay until the retention periods in the table end. To have them deleted sooner, email [hello@merkadoph.se](mailto:hello@merkadoph.se). Your choice is kept only in your own browser, not on our servers. We have turned off Google's advertising features (Google signals and ad personalisation). We don't sell your data, we don't use it to show you ads, and we don't use it to identify you or build profiles of you. We don't send newsletters and we don't keep a mailing list.

## Photos from our events

Our Blogs, Events and Community Impact pages show photos from markets, celebrations and community events, and people can be recognised in them. We share them to tell the story of our community (legitimate interest). If you are in a photo and want it removed or cropped, email [hello@merkadoph.se](mailto:hello@merkadoph.se) and we will take care of it.

## Kwentong Sari-Sari: stories from our shop

Kwentong Sari-Sari is an archive of short stories, sayings and photos from our former shop at Torslanda torg. Some of them are about our customers and friends.

- **What we publish:** the story, its date, and photos. Stories are credited to "a suki" (a regular customer) unless the person agreed to be named, and then only with the name they chose.
- **Legal basis:** we publish a name, a photo where someone can be recognised, or a story that shows who it is about only with that person's consent. For children, we ask a parent or guardian, and the child too when they are old enough. Stories that don't identify anyone are shared to tell the history of the shop and our community (legitimate interest). We don't publish contact details, ages, workplaces, or details about health, religion or immigration status.
- **What we keep privately:** a short note that consent was given and where the proof is kept. The proof itself (for example an email or a message) is kept in our email and file storage (Microsoft 365). Photos are re-saved before upload, which removes location and camera data.
- **Changed your mind?** You can withdraw your consent, or ask us to remove a story about you, at any time: email [hello@merkadoph.se](mailto:hello@merkadoph.se). We remove it from the website straight away; copies of photos in caches disappear within a day, and copies in our encrypted database backups within 30 days. We answer within one month.
- **How long:** published stories stay up while the consent stands. A story we take down for other reasons is kept privately for up to 24 months as our editorial record and then deleted, with its consent record. Drafts that are never published are deleted after 12 months.

## The earlier webshop

Merkado PH's webshop has moved to PH Asian Market ([phasianmarket.se](https://phasianmarket.se)), which is a separate business with its own privacy policy. This website no longer takes orders or payments, and no customer or order data from the former webshop is kept here. For questions about a purchase, delivery or return, contact PH Asian Market.

## Who handles data for us

We use service providers (processors) that only process data on our behalf, under data processing agreements:

- **Cloudflare**: hosts and protects the website, stores our photos and other media files, blocks abusive traffic and AI crawlers, limits how often forms can be sent, and provides our cookie-free visitor statistics (Cloudflare Web Analytics).
- **Supabase**: our database, hosted in the EU (Ireland). Messages from the forms, content and staff accounts are stored here.
- **GitHub** (Microsoft): keeps an encrypted backup of our database for 30 days.
- **Microsoft 365**: our email (hello@merkadoph.se).
- **Google Analytics and Google Tag Manager** (Google Ireland): visitor statistics, only with your consent. Read [Google's privacy policy](https://policies.google.com/privacy).
- **Hotjar** (Hotjar Ltd, Malta, part of Contentsquare): heatmaps, visit recordings with form inputs hidden, and short surveys, only with your consent. Read [Hotjar's privacy policy](https://www.hotjar.com/legal/policies/privacy/).
- **Google reCAPTCHA**: checks that a form message or sign-in comes from a person, not a bot. It loads only when you start using a form, and Google receives technical data about your visit. Read [Google's privacy policy](https://policies.google.com/privacy).

Cloudflare, Microsoft, Google and Hotjar (and their service providers) can process data outside the EU/EEA, for example in the United States. When they do, the transfer is protected by the EU Standard Contractual Clauses or the EU–US Data Privacy Framework.

## Links to other sites

We link to other websites, for example PH Asian Market (phasianmarket.se), event organisers, social media and partners. They have their own privacy policies; this one only covers merkadoph.se.

## Your rights

You can ask us for a copy of your data, and ask us to correct it, delete it, limit how we use it, or give it to you in a portable format. You can also object to how we use it. Email [hello@merkadoph.se](mailto:hello@merkadoph.se) and we will answer within one month.

If you think we handle your data incorrectly, you can complain to the Swedish Authority for Privacy Protection (IMY): [imy.se](https://www.imy.se).

## Changes

If we change how we handle personal data, we update this page and the date at the top.`,

	terms: `*Last updated: 24 November 2026*

These terms apply when you use merkadoph.se. By using the website you accept them.

## About us

The website is run by **Merkado PH** (org. no. 559467-0811), Sweden. Contact: [hello@merkadoph.se](mailto:hello@merkadoph.se)

## What this website is

Merkado PH shares Filipino culture and community in Sweden: stories, events, community projects, a portfolio of our work and notices. Through the website you can also contact our businesses: **Merkado Byggnadsavdelning** (construction and roofing), **Merkado PH Digital** (branding, marketing, websites and consulting) and **Tahooo Corner** (taho for your event).

The website is not a shop, and you can't buy or pay for anything on it. Our webshop has moved to **PH Asian Market** ([phasianmarket.se](https://phasianmarket.se)), a separate webshop with its own terms. Questions about orders, delivery or returns go to them.

## Quotes and bookings

- Asking for a quote or booking through a form is free and doesn't commit you to anything.
- An agreement exists only when we have both confirmed it in writing, for example by accepting a written quote or booking confirmation by email.
- That written quote or confirmation states the price, what is included, the dates and the terms for changes and cancellations. Where it differs from these general terms, it applies.
- If you are a consumer, Swedish consumer law applies, including the Consumer Services Act (Konsumenttjänstlagen) for construction and other services. Nothing in these terms limits your rights under that law.

## Events and offers

- We publish information about events organised by us and by others in good faith. Dates, times, places and prices can change, so check with the organiser before you go. Events organised by others, and their tickets, are the organiser's responsibility.
- Announcements from embassies or authorities link to the official source, which is the one to rely on.
- Offers from partners are given by those partners, on their terms, and are valid only for the period stated.

## Content and copyright

Texts, photos, logos and design on this website belong to Merkado PH or to the people who made them. You are welcome to link to our pages and share them on social media. Don't copy or reuse our content for other purposes without our written permission.

If you are in one of our photos and want it removed, see the [privacy policy](/privacy). If you think something on the website infringes your rights, email us and we will look into it.

## Using the website

Please don't misuse the website or its forms, for example by sending spam, trying to break its security or get into the admin area, or collecting data from it automatically. The admin area is for authorised staff only.

## Accuracy and links

We work to keep the information here correct and up to date, but we can't guarantee that it always is. We link to other websites for your convenience and are not responsible for their content.

## Liability

We are not liable for indirect losses caused by using the website, or by not being able to use it. The website is provided as it is, and we may change or close parts of it. This doesn't limit any liability that can't be limited under Swedish law, or your rights as a consumer.

## Disputes

Contact us first at [hello@merkadoph.se](mailto:hello@merkadoph.se) and we will try to solve it together. As a consumer you can also turn to the Swedish National Board for Consumer Disputes (ARN), [arn.se](https://www.arn.se). Swedish law applies, and disputes are settled by a Swedish court.

## Changes

We may update these terms. The version published on this page applies, with the date at the top.`,

	cookies: `*Last updated: 29 December 2026*

Cookies are small files a website stores in your browser. This page lists the cookies and similar technologies used on merkadoph.se.

**In short:** we use what the website needs to work and stay secure, and statistics cookies from Google Analytics and Hotjar **only if you click Allow statistics** in the cookie banner. We don't use advertising cookies. Our basic visitor statistics (Cloudflare Web Analytics) work without cookies. Visitors don't need an account. Apart from the cookies below, the homepage keeps a few layout numbers in your browser's session storage so that Back and reload return you to the same spot. They contain no personal data and are deleted when you close the tab.

## Cookies and similar technologies we use

| Name | Set by | What it does | How long |
|---|---|---|---|
| \`_GRECAPTCHA\` and related Google data | Google reCAPTCHA | Checks that a form message comes from a person, not a bot. Loads only when you start using a form | Up to 6 months |
| \`mph_stage\` | merkadoph.se | Lets people we invited view the website before it is public. Only after opening a preview link | 30 days |
| \`__cf_bm\` / \`cf_clearance\` (if set) | Cloudflare | Bot protection, and a note that you passed a security check. Our hosting provider may set them to keep the website secure | 30 minutes (\`__cf_bm\`); up to 1 year (\`cf_clearance\`) |
| \`sb-…-auth-token\` | merkadoph.se (Supabase) | Keeps our staff signed in to the admin area. Never set for visitors | Until staff sign out (up to 400 days) |
| \`admin-sidebar-collapsed\` | merkadoph.se | Remembers the layout of the admin area. Never set for visitors | 1 year |
| \`mph-consent\` (local storage, not a cookie) | merkadoph.se | Remembers your choice in the cookie banner, so we don't ask on every page | 12 months, then we ask again |
| \`mph-exp\` (local storage, not a cookie) | merkadoph.se | Only after you click Allow statistics. Remembers which version of a page section you see while we compare two versions (A/B test), so it stays the same on every visit. Deleted if you withdraw consent | Until you withdraw consent or clear your browser data |
| \`_ga\`, \`_ga_…\` | Google Analytics | Only after you click Allow statistics. A random ID that tells Google Analytics whether a visit comes from a browser it has seen before | 2 years |
| \`_hjSessionUser_…\` | Hotjar | Only after you click Allow statistics. A random ID that recognises your browser on later visits | 1 year |
| \`_hjSession_…\` and other \`_hj…\` data (cookies and local storage) | Hotjar | Only after you click Allow statistics. Links the pages of one visit together and remembers survey answers | 30 minutes to 1 year |
| \`hl-left\` (session storage, not a cookie) | merkadoph.se | Remembers where you were on the homepage so Back and reload return you to the same spot. Layout numbers only, no personal data | Until you close the tab |

## Statistics and marketing

We use **Cloudflare Web Analytics** to count visits and see which pages people read. It doesn't set cookies, doesn't store anything in your browser and doesn't recognise you between visits, so it needs no consent.

**Google Analytics** and **Hotjar** load only after you click **Allow statistics** in the cookie banner. They help us see which pages work and where visitors get stuck. Hotjar can record visits (mouse movement, clicks and scrolling) with everything you type into forms hidden. We have turned off Google's advertising features. Change your choice at any time under **Cookie settings** at the bottom of every page; choosing No thanks deletes their cookies. See the [privacy policy](/privacy) for what they collect.

We don't use Facebook pixels, remarketing or advertising tags. Our Google Ads account is linked to Google Analytics only to measure results. Ad storage and ad data sharing are switched off, so no visitor data is sent to Google Ads.

## Links and shared content

Links to YouTube, Facebook and other sites take you to those sites, which use their own cookies under their own policies. Opening a link is your choice; nothing from those sites loads on our pages.

## Managing cookies

You can see and delete cookies in your browser's settings, and block them for this website. The website works without cookies, except that the forms need reCAPTCHA to send your message. If it is blocked, email us at [hello@merkadoph.se](mailto:hello@merkadoph.se) instead.

## Questions

Email [hello@merkadoph.se](mailto:hello@merkadoph.se). How we handle personal data is explained in our [privacy policy](/privacy).`,
};

/** Fills a legal text's placeholders from the SEO business details. */
export function fillLegal(text: string, s: SeoSettings): string {
	const address = [s.street, [s.postal_code, s.city].filter(Boolean).join(" "), s.country === "SE" || !s.country ? "Sweden" : s.country].filter(Boolean).join(", ");
	return text
		.replaceAll("{{business}}", s.business_name)
		.replaceAll("{{legal_name}}", s.legal_name || s.business_name)
		.replaceAll("{{email}}", s.email || "us through the contact form on our homepage")
		.replaceAll("{{phone}}", s.phone ? `, ${s.phone}` : "")
		.replaceAll("{{address}}", address);
}

export const legalTemplate = (id: LegalPageId) => TEMPLATES[id];
