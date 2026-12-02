import type { Metadata } from "next";
import { KwentoForm } from "../kwento-form";
import { KWENTO_ERRORS } from "../notices";
import { requireAdmin } from "@/lib/auth";
import { messageFor, param } from "@/lib/content";
import { PageHeader } from "@/components/admin/page-header";
import { FlashMessage } from "@/components/ui/alert";

export const metadata: Metadata = { title: "New story" };

export default async function NewKwentoPage({ searchParams }: PageProps<"/admin/kwento/new">) {
	await requireAdmin();
	const params = await searchParams;
	const errors = param(params, "error")
		.split(",")
		.map((c) => messageFor(KWENTO_ERRORS, c))
		.filter(Boolean);
	return (
		<>
			<PageHeader
				title="New story"
				breadcrumbs={[
					{ label: "Admin", href: "/admin" },
					{ label: "Kwentong Sari-Sari", href: "/admin/kwento" },
					{ label: "New" },
				]}
			/>
			<div className="mb-6 space-y-3">
				{errors.map((e) => (
					<FlashMessage key={e} error={e} />
				))}
			</div>
			<KwentoForm />
		</>
	);
}
