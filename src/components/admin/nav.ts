import { BriefcaseBusiness, NotebookPen, GalleryHorizontalEnd, CalendarDays, Tag, Database, FileText, Globe, Images, Inbox, LayoutDashboard, ScrollText, ShieldCheck, ShoppingBag, TicketPercent, Users, Zap, type LucideIcon, Megaphone } from "lucide-react";

export type NavLeaf = { label: string; href: string };
export type NavItem = { label: string; icon: LucideIcon; href?: string; children?: NavLeaf[] };
export type NavSection = { title: string; items: NavItem[] };

export const adminNav: NavSection[] = [
	{
		title: "Overview",
		items: [
			{ label: "Dashboard", icon: LayoutDashboard, href: "/admin" },
			{ label: "Inbox", icon: Inbox, href: "/admin/inbox" },
		],
	},
	{
		title: "Content",
		items: [
			{
				label: "Blogs",
				icon: FileText,
				children: [
					{ label: "All posts", href: "/admin/blogs" },
					{ label: "New post", href: "/admin/blogs/new" },
				],
			},
			{
				label: "Events",
				icon: CalendarDays,
				children: [
					{ label: "All events", href: "/admin/events" },
					{ label: "New event", href: "/admin/events/new" },
				],
			},
			{
				label: "Promotions",
				icon: TicketPercent,
				children: [
					{ label: "All promotions", href: "/admin/promotions" },
					{ label: "New promotion", href: "/admin/promotions/new" },
				],
			},
			{
				label: "Bulletin Board",
				icon: Megaphone,
				children: [
					{ label: "All items", href: "/admin/bulletin" },
					{ label: "New item", href: "/admin/bulletin/new" },
					{ label: "Categories", href: "/admin/bulletin/categories" },
					{ label: "Publishers", href: "/admin/bulletin/publishers" },
				],
			},
			{
				label: "Kwentong Sari-Sari",
				icon: NotebookPen,
				children: [
					{ label: "All stories", href: "/admin/kwento" },
					{ label: "New story", href: "/admin/kwento/new" },
				],
			},
			{
				label: "Services",
				icon: BriefcaseBusiness,
				children: [
					{ label: "All services", href: "/admin/services" },
					{ label: "New service", href: "/admin/services/new" },
				],
			},
			{
				label: "Community Impact",
				icon: GalleryHorizontalEnd,
				children: [
					{ label: "All entries", href: "/admin/portfolio" },
					{ label: "New entry", href: "/admin/portfolio/new" },
				],
			},
			{ label: "Tags", icon: Tag, href: "/admin/tags" },
			{ label: "Media", icon: Images, href: "/admin/media" },
		],
	},
	{
		title: "Shop",
		items: [
			{
				label: "Shop",
				icon: ShoppingBag,
				children: [
					{ label: "Overview & settings", href: "/admin/shop" },
					{ label: "Products", href: "/admin/shop/products" },
					{ label: "Add product", href: "/admin/shop/products/new" },
					{ label: "Categories", href: "/admin/shop/categories" },
					{ label: "Product tags", href: "/admin/shop/tags" },
					{ label: "Orders", href: "/admin/shop/orders" },
					{ label: "Payments", href: "/admin/shop/payments" },
						{ label: "Shipping", href: "/admin/shop/shipping" },
						{ label: "Tax (VAT)", href: "/admin/shop/tax" },
				],
			},
		],
	},
	{
		title: "Settings",
		items: [
			{
				label: "Users",
				icon: Users,
				children: [
					{ label: "All users", href: "/admin/users" },
					{ label: "Add user", href: "/admin/users/new" },
				],
			},
			{
				label: "SEO",
				icon: Globe,
				children: [
					{ label: "Site & search", href: "/admin/seo" },
					{ label: "Redirects", href: "/admin/seo/redirects" },
					{ label: "Legal pages", href: "/admin/seo/legal" },
				],
			},
			{ label: "Security", icon: ShieldCheck, href: "/admin/security" },
			{ label: "Audit log", icon: ScrollText, href: "/admin/audit" },
			{ label: "Supabase", icon: Database, href: "/admin/supabase" },
			{ label: "Cache", icon: Zap, href: "/admin/cache" },
		],
	},
];

/** Every link in the nav, used to pick the single most specific match for the current path. */
const allHrefs = adminNav.flatMap((s) => s.items.flatMap((i) => (i.children ? i.children.map((c) => c.href) : i.href ? [i.href] : [])));

export function activeHref(pathname: string): string | undefined {
	return allHrefs
		.filter((href) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/")))
		.sort((a, b) => b.length - a.length)[0];
}
