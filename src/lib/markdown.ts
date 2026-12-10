import "server-only";

import rehypeShiki from "@shikijs/rehype";
import type { PluggableList } from "unified";
import { renderMarkdown as render, SHIKI_OPTIONS, type Heading } from "../../shared/markdown";

export type { Heading };

const shikiHighlighting: PluggableList = [[rehypeShiki, SHIKI_OPTIONS]];

// Markdown → HTML at build time, through the pipeline the admin's preview shares.
export const renderMarkdown = (markdown: string) => render(markdown, shikiHighlighting);
