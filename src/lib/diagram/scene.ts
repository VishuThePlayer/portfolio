// What a system diagram is made of. A scene is plain data: boxes placed by hand for a wide and a
// narrow drawing, the lines between them, and the walks ("flows") a reader can follow through it.
// layout.ts turns a scene into SVG geometry, and player.ts animates a flow over the drawn SVG.

export type LayoutName = "wide" | "narrow";
export const layoutNames: LayoutName[] = ["wide", "narrow"];

/** x, y, width, height in the drawing's own units. */
export type Box = [x: number, y: number, width: number, height: number];
export type Point = [x: number, y: number];

/**
 * How a box is drawn. `outside` is something beyond the machine (dashed), `gate` is the bar where
 * a person decides, and `bus` is a shared resource other boxes tap into.
 */
export type NodeKind = "code" | "model" | "outside" | "gate" | "bus";

export type SceneNode = {
  id: string;
  label: string;
  kind: NodeKind;
  /** A small word beside the label. Model and code boxes get theirs from the kind. */
  tag?: string;
  wide: Box;
  narrow: Box;
  /** A shorter label for the narrow drawing. */
  narrowLabel?: string;
};

export type SceneEdge = {
  from: string;
  to: string;
  /** A dashed link to a shared resource. It has no arrowhead and no flow walks along it. */
  tap?: true;
  /** The corners of the line, when the straight or one-bend route between the boxes won't do. */
  wide?: Point[];
  narrow?: Point[];
};

export type FlowStep = { node: string; text: string };
export type Flow = { id: string; name: string; steps: FlowStep[] };

export type Scene = {
  /** One sentence saying what the drawing shows, for the figure's caption. */
  caption: string;
  size: Record<LayoutName, [width: number, height: number]>;
  nodes: SceneNode[];
  edges: SceneEdge[];
  /** Outlines around boxes that belong together, and the words that name them. */
  frames: Record<LayoutName, Box[]>;
  titles: Record<LayoutName, { text: string; at: Point }[]>;
  flows: Flow[];
};

export const edgeId = (from: string, to: string) => `${from}-${to}`;

export const nodeTag = (node: SceneNode) => node.tag ?? (node.kind === "model" || node.kind === "code" ? node.kind : undefined);

export type StepState = "idle" | "on" | "now";

/**
 * What is lit when a flow stands at one of its steps: the boxes and lines already passed are `on`,
 * the box it stands at is `now`. While the flow is still travelling to that box (`arrived` false),
 * the line is lit and the box is not yet.
 */
export function litAt(flow: Flow, step: number, arrived = true): { nodes: Record<string, StepState>; edges: Set<string> } {
  const nodes: Record<string, StepState> = {};
  const edges = new Set<string>();
  flow.steps.slice(0, step + 1).forEach(({ node }, index) => {
    if (index > 0) edges.add(edgeId(flow.steps[index - 1].node, node));
    if (index < step) nodes[node] = "on";
    else if (arrived) nodes[node] = "now";
  });
  return { nodes, edges };
}

// A project's Markdown says where its diagram goes with a line of its own: <!-- diagram: name -->.
// The Markdown renderer drops HTML comments, so anywhere else (the admin's preview, a feed) the
// line simply isn't there.
const DIAGRAM_LINE = /^[ \t]*<!--\s*diagram:\s*([a-z0-9-]+)\s*-->[ \t]*$/m;

/** Splits a Markdown body at its diagram line. Without one, everything is `before`. */
export function splitAtDiagram(markdown: string): { before: string; diagram: string | null; after: string } {
  const match = DIAGRAM_LINE.exec(markdown);
  if (!match) return { before: markdown, diagram: null, after: "" };
  return { before: markdown.slice(0, match.index), diagram: match[1], after: markdown.slice(match.index + match[0].length) };
}
