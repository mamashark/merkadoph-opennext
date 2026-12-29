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
| `generate_lead` | The contact form was sent successfully | `form_name: "contact"`, `lead_topic` (the chosen topic, or `other`) | same | **Key event** |
| `form_error` | Sending failed | `form_name: "contact"`, `error_type`: `validation`, `rate_limited`, `recaptcha` or `server` | same (`code` from `src/app/contact-actions.ts`) | Event |
| `sky_open` | A visitor opens the homepage sky (Open button or the sun) | none | `src/components/highlights/highlights-stage.tsx` | Event |
| `highlight_open` | A visitor opens a Highlight on the homepage (not when the URL is restored) | `highlight`: `blogs`, `events`, `impact`… | same | Event |

Contact forms are on the homepage, /tahooo, /bygg and /digital; the page tells them apart (`page_location`).

Known limit: the contact form's spam check answers "success" to bots and to forms sent within 3 seconds, without saving the message. Those count as `generate_lead` if the sender allowed statistics. Compare with Admin → Inbox when it matters.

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
2. **GA4 event tag "dataLayer events"**: event name `{{Event}}`; trigger: Custom Event, regex `^(form_start|generate_lead|form_error|sky_open|highlight_open)$`; parameters `form_name`, `lead_topic`, `error_type`, `highlight` from Data Layer Variables of the same names.
3. **Hotjar**: the built-in "Hotjar Tracking Code" template with the Hotjar site ID; trigger: All Pages. Custom HTML tags and Custom JavaScript variables are blocked on the site (`gtm.blocklist: ["customScripts"]`), so use templates only.
4. Publish with a version name and a short note on what changed.

## GA4 settings

- Custom dimensions (event scope): `form_name`, `lead_topic`, `error_type`, `highlight`.
- Key events: `generate_lead` (and `partner_click` if used).
- Data retention 14 months; Google signals off; ad personalisation off (the privacy policy says so).
- Google Ads: linked for importing key events as conversions only. No remarketing; ad consents are denied, so imports are limited or modelled.

## Changing this plan

Add the event here first, then send it with `track()`, add it to the GTM trigger regex, and add any new parameter as a GA4 custom dimension. Never add a parameter that could hold personal data.
