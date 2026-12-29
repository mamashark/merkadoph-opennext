# Tracking plan: merkadoph.se

Owner: Kay. Last updated: 2026-12-29.

## Principles

- **Consent first.** Google Tag Manager, GA4 and Hotjar load only after a visitor clicks "Allow statistics" (Consent Mode v2, basic mode; `src/lib/consent.ts`). Cloudflare Web Analytics (cookieless) counts every visit, so the gap between the two shows the consent rate.
- **The code sends only what GTM can't see.** Page views, outbound clicks (including the phasianmarket.se partner links), scrolling, file downloads and site search come from GA4's enhanced measurement and GTM triggers, not from code.
- **No personal data.** Event parameters are fixed values (form name, a topic chosen from a list, an error type, a Highlight ID). Nothing a visitor types is ever sent.
- **One function.** Code sends events only through `track(event, params)` in `src/lib/consent.ts`, which does nothing without consent.

## Events sent by the site (dataLayer)

| Event | When | Parameters | Where in the code | GA4 |
|---|---|---|---|---|
| `form_start` | First focus in a contact form (once per form) | `form_name: "contact"` | `src/components/home/contact-form.tsx` | Event |
| `generate_lead` | The contact form was sent successfully | `form_name: "contact"`, `lead_topic` (the chosen topic, or `other`), `exp_contact_copy` (the visitor's A/B variant, if any) | same | **Key event** |
| `form_error` | Sending failed | `form_name: "contact"`, `error_type`: `validation`, `rate_limited`, `recaptcha` or `server` | same (`code` from `src/app/contact-actions.ts`) | Event |
| `sky_open` | A visitor opens the homepage sky (Open button or the sun); not when the code unfolds it after a Highlight link | none | `src/components/highlights/highlights-stage.tsx` | Event |
| `highlight_open` | A visitor opens a Highlight on the homepage (not when the URL is restored) | `highlight`: `blogs`, `events`, `impact`… | same | Event |
| `experiment_impression` | The A/B-tested part is half on screen (once per page view) | `experiment_id`, `variant_id` | `src/components/highlights/contact-intro.tsx` | Event |

Contact forms are on the homepage, /tahooo, /bygg and /digital; the page tells them apart (`page_location`).

Known limits: if sending fails because the network drops (the request never returns), no event is sent. The contact form's spam check answers "success" to bots and to forms sent within 3 seconds, without saving the message. Those count as `generate_lead` if the sender allowed statistics. Compare with Admin → Inbox when it matters.

## Measured without code (GA4 and GTM settings)

| What | How |
|---|---|
| Page views, including client-side navigation | GA4 enhanced measurement: "Page changes based on browser history events" **on**. Opening a Highlight changes the URL (`?world=…`), so it also counts as a page view of that URL: a virtual page per Highlight. |
| Outbound clicks (partner shop, press, social) | Enhanced measurement: outbound clicks **on**. For the partner shop, create a GA4 event `partner_click` from `click` where `link_domain` contains `phasianmarket.se`, and mark it as a key event if it matters for the business. |
| Site search | Enhanced measurement: site search **on**, query parameter `q` (/search?q=…). |
| Scroll depth, file downloads | Enhanced measurement **on** (90% scroll; PDF and other downloads). |
| "Get in touch" clicks | GTM: Click – Just Links trigger, Click URL contains `#contact` → GA4 event `contact_cta_click`. |
| Form interactions | Enhanced measurement: form interactions **off**: it misreads React forms, and the site sends `form_start` / `generate_lead` itself. |

## GTM setup (container)

1. **Google tag**: tag ID = the GA4 measurement ID; trigger: Initialization – All Pages. Consent is already granted when GTM loads (basic mode), and ad consents stay denied.
2. **GA4 event tag "dataLayer events"**: event name `{{Event}}`; trigger: Custom Event, regex `^(form_start|generate_lead|form_error|sky_open|highlight_open|experiment_impression)$`; parameters `form_name`, `lead_topic`, `error_type`, `highlight`, `experiment_id`, `variant_id`, `exp_contact_copy` from Data Layer Variables of the same names.
3. **Hotjar**: the built-in "Hotjar Tracking Code" template with the Hotjar site ID; trigger: All Pages. Custom HTML tags and Custom JavaScript variables are blocked on the site (`gtm.blocklist: ["customScripts"]`), so use templates only.
4. Publish with a version name and a short note on what changed.

## Content Security Policy and debugging

The site's CSP allows GTM, GA4 and Hotjar on public pages only (`next.config.ts`); /admin and /login keep a stricter policy. Two consequences:

- **GTM Preview / Tag Assistant doesn't work on the live site**: it needs tagassistant.google.com and other hosts the CSP doesn't allow. Debug on a local or preview build instead, or check events in GA4 → Admin → DebugView. Don't loosen the live CSP for it.
- If a tag added in GTM needs a new host (for example Google Ads' `www.google.com/ccm/collect`, or a Hotjar feature), it is blocked and logs a CSP error in the browser console. Check the console after every GTM publish, and add hosts to `next.config.ts` only on purpose (Strict rule 9: Kay's OK).

## GA4 settings

- Custom dimensions (event scope): `form_name`, `lead_topic`, `error_type`, `highlight`, `experiment_id`, `variant_id`, `exp_contact_copy`.
- Key events: `generate_lead` (and `partner_click` if used).
- Data retention 14 months; Google signals off; ad personalisation off (the privacy policy says so).
- Google Ads: linked for importing key events as conversions only. No remarketing; ad consents are denied, so imports are limited or modelled.

## A/B tests

Homemade, no testing tool (`src/lib/experiments.ts`). Only visitors who allowed statistics take part; everyone else sees the control and stores nothing. A visitor gets a random variant once (kept in localStorage `mph-exp`, removed when consent is withdrawn). Only visitors who had already consented when the page loaded take part; someone who clicks Allow mid-page joins on their next page load (otherwise only B, the variant that changes on screen, would get an impression for that page view, biasing the groups). The server always renders the control; variant B is swapped in at hydration. Usually the section is far below the fold by then; on a `/#contact` landing the swap can be seen for a moment.

### Running test: `contact_copy_2026_12`

| | |
|---|---|
| Where | Homepage contact section: heading and intro text (`src/lib/home-content.ts`, `contact` and `contact.variantB`) |
| A (control) | "Let’s create something *good*." / "Have an idea, a project or a story worth sharing? Let’s collaborate! Contact us." |
| B | "Tell us about your *idea*." / "Planning an event, a collaboration or a story for Kwentong Sari-Sari? Send us a message. We usually reply within 1–2 business days." |
| Hypothesis | Naming what people can write about, and saying how fast we reply, makes more visitors who see the section send a message. |
| Primary metric | Users with `generate_lead` ÷ users with `experiment_impression`, per `variant_id` |
| Guardrails | `form_error` rate per variant; `form_start` per impression (does B start more forms but finish fewer?) |
| Split | 50/50 |
| Decision rule (set before starting) | Run in full weeks until each variant has about 3,800 impressions (see below), for at least 4 weeks and at most 12. Don't stop early because one variant leads. Then compare with a two-proportion test (95%). If the result isn't significant, keep A and write down what was learned. |

**Be honest about traffic.** Leads are rare on a small site. With a 2% lead rate, detecting a 50% relative lift (2% → 3%) at 95% confidence and 80% power needs about 3,800 impressions per variant. Only consenting visitors count. At low traffic the test is more likely to be inconclusive than to find a winner; that is still a valid result, and the setup is the same one a high-traffic site would use.

### Analysing in GA4

Explore → Free form: rows `variant_id`, values Total users; filter event name = `experiment_impression`. Then a second table with event name = `generate_lead`, filtered to `page_location` = the homepage, and rows `exp_contact_copy` (leads from /tahooo, /bygg and /digital carry the variant too, but never saw the test). Or build a Funnel exploration (`experiment_impression` → `form_start` → `generate_lead`) broken down by `variant_id`. For a proper significance test, export the counts (or link GA4 to BigQuery, free tier).

### Ending a test

Make the winning copy the normal copy, delete `variantB`, and set the test's `active: false` (or remove it from `EXPERIMENTS`). Record the result here.

## Changing this plan

Add the event here first, then send it with `track()`, add it to the GTM trigger regex, and add any new parameter as a GA4 custom dimension. Never add a parameter that could hold personal data.
