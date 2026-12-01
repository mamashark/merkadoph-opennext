"use client";

import { useMemo } from "react";
import type { PortfolioImage } from "@/lib/portfolio";
import { PhotoViewer } from "@/components/site/photo-viewer";

/**
 * Full-screen viewer for portfolio images: the shared PhotoViewer (src/components/site/photo-viewer.tsx, spec v3 §5.2)
 * with the slideshow on and the images optimised by next/image. The caption is the description, or the alt text.
 */
export function PortfolioLightbox({ images, title, index, onIndex, onClose }: { images: PortfolioImage[]; title: string; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
	const items = useMemo(() => images.map((i) => ({ url: i.url, alt: i.alt, caption: i.description || i.alt })), [images]);
	return <PhotoViewer items={items} title={title} index={index} onIndex={onIndex} onClose={onClose} slideshow />;
}
