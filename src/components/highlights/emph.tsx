/** "Let’s create something *good*." → text with the starred words in <em>. Shared by server and client components. */
export const emph = (text: string, emProps?: React.HTMLAttributes<HTMLElement>) =>
	text.split(/\*([^*]+)\*/).map((part, i) => (i % 2 ? <em key={i} {...emProps}>{part}</em> : part));
