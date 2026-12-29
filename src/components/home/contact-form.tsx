"use client";

import { useActionState, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Loader2, Send } from "lucide-react";
import { sendContactMessage, type ContactState } from "@/app/contact-actions";
import { preloadRecaptcha, withRecaptcha } from "@/lib/recaptcha-client";
import { RecaptchaNotice } from "@/components/ui/recaptcha-notice";
import { cn } from "@/lib/ui";
import { track } from "@/lib/consent";
import { experimentParams } from "@/lib/experiments";

// White fields in both themes (Kay, 2026-11-26): on the night-sky page they read as clear input areas.
const field =
	"block w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 placeholder:text-stone-500 transition-[border-color,box-shadow] focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 dark:focus:ring-teal-400/70";
const label = "mb-1.5 block text-sm font-medium text-stone-800 dark:text-stone-200";
const errorText = "mt-1 text-xs font-medium text-red-700 dark:text-red-400";

/** Wording per language. The Server Action answers in English, so a Swedish form shows its own messages instead. */
const TEXT = {
	en: {
		sent: "Message sent",
		name: "Name",
		email: "Email",
		phone: "Phone",
		optional: "(optional)",
		topic: "What can we help with?",
		chooseTopic: "Choose a topic",
		extraTopics: [
			["Community & events", "Community & events"],
			["Something else", "Something else"],
		],
		message: "Message",
		placeholder: "Tell us what you have in mind: what, where and when.",
		privacy: "We only use your details to reply to you.",
		sending: "Sending…",
		send: "Send message",
		success: null,
		fieldErrors: null,
		checkFields: null,
		failed: null,
	},
	sv: {
		sent: "Meddelandet är skickat",
		name: "Namn",
		email: "E-post",
		phone: "Telefon",
		optional: "(valfritt)",
		topic: "Vad kan vi hjälpa dig med?",
		chooseTopic: "Välj ett ämne",
		extraTopics: [["Something else", "Något annat"]],
		message: "Meddelande",
		placeholder: "Berätta om ditt projekt: typ av tak, ungefärlig storlek, plats och när.",
		privacy: "Vi använder bara dina uppgifter för att svara dig.",
		sending: "Skickar…",
		send: "Skicka meddelande",
		success: "Tack! Vi svarar oftast inom 1–2 arbetsdagar.",
		fieldErrors: { name: "Fyll i ditt namn.", email: "Ange en giltig e-postadress.", phone: "Kontrollera telefonnumret.", topic: "Välj ett ämne.", message: "Skriv ett meddelande." } as Record<string, string>,
		checkFields: "Kontrollera de markerade fälten.",
		failed: "Det gick inte att skicka meddelandet just nu. Försök igen om en stund.",
	},
} as const;

/** The only client piece of the contact section: keeps typed values and shows inline results. */
export function ContactForm({ topics, locale = "en" }: { topics: string[]; locale?: "en" | "sv" }) {
	const t = TEXT[locale];
	// reCAPTCHA token is added just before the Server Action runs.
	// Statistics (docs/TRACKING_PLAN.md), only with consent: started, sent (GA4 key event generate_lead) or failed and why.
	// The topic is one of the fixed options; nothing the visitor typed is sent.
	const [state, action, pending] = useActionState<ContactState, FormData>(async (prev, fd) => {
		let result: ContactState;
		try {
			result = await sendContactMessage(prev, await withRecaptcha(fd, "contact"));
		} catch (err) {
			track("form_error", { form_name: "contact", error_type: "network" });
			throw err;
		}
		const topic = String(fd.get("topic") ?? "");
		const lead_topic = topics.includes(topic) || t.extraTopics.some(([value]) => value === topic) ? topic : "other";
		if (result.status === "success" && !result.spam) track("generate_lead", { form_name: "contact", lead_topic, ...experimentParams() });
		else if (result.status === "error") track("form_error", { form_name: "contact", error_type: result.code ?? "server" });
		return result;
	}, { status: "idle" });
	const started = useRef(false);
	const onStart = () => {
		void preloadRecaptcha();
		if (started.current) return;
		started.current = true;
		track("form_start", { form_name: "contact" });
	};
	const [startedAt] = useState(() => Date.now());

	if (state.status === "success") {
		return (
			<div role="status" className="flex flex-col items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50 p-6 text-teal-900 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-100">
				<CheckCircle2 className="h-7 w-7" aria-hidden />
				<p className="text-lg font-semibold">{t.sent}</p>
				<p className="text-sm">{t.success ?? state.message}</p>
			</div>
		);
	}

	const rawErr = state.errors ?? {};
	const err: Partial<Record<string, string>> = t.fieldErrors ? Object.fromEntries(Object.keys(rawErr).map((k) => [k, t.fieldErrors![k] ?? rawErr[k]])) : rawErr;
	const errorMessage = t.checkFields ? (Object.keys(rawErr).length ? t.checkFields : t.failed) : state.message;
	const v = state.values;
	return (
		<form key={JSON.stringify(v ?? {})} action={action} onFocusCapture={onStart} noValidate className="space-y-4" aria-describedby={state.status === "error" ? "contact-error" : undefined}>
			{/* Spam traps */}
			<input type="hidden" name="started_at" value={startedAt} />
			<div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
				<label htmlFor="company">Company</label>
				<input id="company" name="company" tabIndex={-1} autoComplete="off" />
			</div>

			{state.status === "error" && errorMessage && (
				<p id="contact-error" role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
					{errorMessage}
				</p>
			)}

			<div className="grid gap-4 sm:grid-cols-2">
				<div>
					<label htmlFor="c-name" className={label}>
						{t.name}
					</label>
					<input id="c-name" name="name" defaultValue={v?.name} required maxLength={120} autoComplete="name" aria-invalid={!!err.name} aria-describedby={err.name ? "c-name-err" : undefined} className={cn(field, err.name && "border-red-500")} />
					{err.name && (
						<p id="c-name-err" className={errorText}>
							{err.name}
						</p>
					)}
				</div>
				<div>
					<label htmlFor="c-email" className={label}>
						{t.email}
					</label>
					<input
						id="c-email"
						name="email"
						defaultValue={v?.email}
						type="email"
						required
						maxLength={254}
						autoComplete="email"
						aria-invalid={!!err.email}
						aria-describedby={err.email ? "c-email-err" : undefined}
						className={cn(field, err.email && "border-red-500")}
					/>
					{err.email && (
						<p id="c-email-err" className={errorText}>
							{err.email}
						</p>
					)}
				</div>
				<div>
					<label htmlFor="c-phone" className={label}>
						{t.phone} <span className="font-normal text-stone-600 dark:text-stone-400">{t.optional}</span>
					</label>
					<input id="c-phone" name="phone" defaultValue={v?.phone} type="tel" maxLength={40} autoComplete="tel" className={field} />
				</div>
				<div>
					<label htmlFor="c-topic" className={label}>
						{t.topic}
					</label>
					<div className="relative">
					<select id="c-topic" name="topic" defaultValue={v?.topic ?? ""} className={cn(field, "cursor-pointer appearance-none pr-11")}>
						<option value="">{t.chooseTopic}</option>
						{topics.map((t) => (
							<option key={t} value={t}>
								{t}
							</option>
						))}
						{t.extraTopics.map(([value, text]) => (
							<option key={value} value={value}>
								{text}
							</option>
						))}
					</select>
					<ChevronDown className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-stone-500" aria-hidden />
					</div>
				</div>
			</div>

			<div>
				<label htmlFor="c-message" className={label}>
					{t.message}
				</label>
				<textarea
					id="c-message"
					name="message"
					defaultValue={v?.message}
					required
					rows={5}
					maxLength={5000}
					placeholder={t.placeholder}
					aria-invalid={!!err.message}
					aria-describedby={err.message ? "c-message-err" : undefined}
					className={cn(field, err.message && "border-red-500")}
				/>
				{err.message && (
					<p id="c-message-err" className={errorText}>
						{err.message}
					</p>
				)}
			</div>

			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div className="space-y-1">
					<p className="text-xs text-stone-600 dark:text-stone-400">{t.privacy}</p>
					<RecaptchaNotice locale={locale} />
				</div>
				<button
					type="submit"
					disabled={pending}
					className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-stone-900 px-6 text-sm font-semibold text-white transition hover:bg-stone-800 active:bg-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:opacity-60 dark:bg-white dark:text-stone-900 dark:hover:bg-stone-200 dark:active:bg-stone-300 dark:focus-visible:ring-offset-stone-950"
				>
					{pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
					{pending ? t.sending : t.send}
				</button>
			</div>
		</form>
	);
}
