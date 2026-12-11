import { asterick } from "./asterick";
import type { Scene } from "./scene";

// Every diagram a project page can ask for by name, with `<!-- diagram: name -->` in its Markdown.
export const diagrams = { asterick } satisfies Record<string, Scene>;
export type DiagramName = keyof typeof diagrams;

export const isDiagramName = (name: string | null): name is DiagramName => name !== null && Object.hasOwn(diagrams, name);
