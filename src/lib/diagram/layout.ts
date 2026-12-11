import { edgeId, type Box, type LayoutName, type Point, type Scene, type SceneNode } from "./scene";

// Turns a scene into what the SVG needs: where each box sits in one layout, the path of every
// line with its arrowhead, and where the bar's checkpoints go. Pure arithmetic, so the page is
// drawn at build time and the browser only animates it.

export type DrawnNode = { node: SceneNode; box: Box; label: string; /** Taller than wide: its label runs upwards. */ upright: boolean };
export type DrawnEdge = { id: string; tap: boolean; path: string; /** The arrowhead's three corners, or nothing for a tap. */ head: string | null };
export type Drawing = {
  size: [width: number, height: number];
  nodes: DrawnNode[];
  edges: DrawnEdge[];
  /** Where a line enters a gate: the spot that waits and then turns to a tick. Named after the box the line came from. */
  checkpoints: { id: string; at: Point }[];
  frames: Box[];
  titles: { text: string; at: Point }[];
};

const CORNER = 8;
const HEAD_LENGTH = 6;
const HEAD_HALF_WIDTH = 3.5;

const round = (value: number) => Math.round(value * 100) / 100;
const centre = ([x, y, width, height]: Box): Point => [x + width / 2, y + height / 2];

/** The shared middle of two ranges, or null when they don't overlap. */
function sharedMiddle(startA: number, lengthA: number, startB: number, lengthB: number): number | null {
  const from = Math.max(startA, startB);
  const to = Math.min(startA + lengthA, startB + lengthB);
  return from < to ? (from + to) / 2 : null;
}

/**
 * The line between two boxes when the scene doesn't spell it out: straight across where they
 * share a row or a column, otherwise out of the side of the first and into the top or bottom of the second.
 */
export function route(a: Box, b: Box): Point[] {
  const [ax, ay, aw, ah] = a;
  const [bx, by, bw, bh] = b;
  const y = sharedMiddle(ay, ah, by, bh);
  if (y !== null) return bx > ax ? [[ax + aw, y], [bx, y]] : [[ax, y], [bx + bw, y]];
  const x = sharedMiddle(ax, aw, bx, bw);
  if (x !== null) return by > ay ? [[x, ay + ah], [x, by]] : [[x, ay], [x, by + bh]];
  const [, startY] = centre(a);
  const [endX] = centre(b);
  return [[endX > ax ? ax + aw : ax, startY], [endX, startY], [endX, by > ay ? by : by + bh]];
}

const towards = ([fromX, fromY]: Point, [toX, toY]: Point, distance: number): Point => {
  const length = Math.hypot(toX - fromX, toY - fromY) || 1;
  return [fromX + ((toX - fromX) / length) * distance, fromY + ((toY - fromY) / length) * distance];
};

/** A path through the points with its corners rounded off. */
export function roundedPath(points: Point[]): string {
  const at = ([x, y]: Point) => `${round(x)} ${round(y)}`;
  let path = `M${at(points[0])}`;
  for (let index = 1; index < points.length - 1; index++) {
    const corner = points[index];
    const radius = Math.min(
      CORNER,
      Math.hypot(corner[0] - points[index - 1][0], corner[1] - points[index - 1][1]) / 2,
      Math.hypot(points[index + 1][0] - corner[0], points[index + 1][1] - corner[1]) / 2,
    );
    path += ` L${at(towards(corner, points[index - 1], radius))} Q${at(corner)} ${at(towards(corner, points[index + 1], radius))}`;
  }
  return `${path} L${at(points[points.length - 1])}`;
}

/** A small triangle whose tip is the line's last point. */
function arrowhead(points: Point[]): string {
  const tip = points[points.length - 1];
  const [backX, backY] = towards(tip, points[points.length - 2], HEAD_LENGTH);
  const acrossX = ((tip[1] - backY) / HEAD_LENGTH) * HEAD_HALF_WIDTH;
  const acrossY = ((backX - tip[0]) / HEAD_LENGTH) * HEAD_HALF_WIDTH;
  return [tip, [backX + acrossX, backY + acrossY], [backX - acrossX, backY - acrossY]].map(([x, y]) => `${round(x)},${round(y)}`).join(" ");
}

export function draw(scene: Scene, layout: LayoutName): Drawing {
  const nodes = new Map(scene.nodes.map((node) => [node.id, node]));
  const boxOf = (id: string): Box => {
    const node = nodes.get(id);
    if (!node) throw new Error(`The diagram has a line to "${id}", which is not one of its boxes.`);
    return node[layout];
  };

  const checkpoints: Drawing["checkpoints"] = [];
  const edges = scene.edges.map((edge): DrawnEdge => {
    const points = edge[layout] ?? route(boxOf(edge.from), boxOf(edge.to));
    if (!edge.tap && nodes.get(edge.to)?.kind === "gate") {
      // Level with the line where it comes in, and in the middle of the bar the other way.
      const [endX, endY] = points[points.length - 1];
      const [beforeX] = points[points.length - 2];
      const [middleX, middleY] = centre(boxOf(edge.to));
      checkpoints.push({ id: edge.from, at: beforeX === endX ? [endX, middleY] : [middleX, endY] });
    }
    return { id: edgeId(edge.from, edge.to), tap: Boolean(edge.tap), path: roundedPath(points), head: edge.tap ? null : arrowhead(points) };
  });

  return {
    size: scene.size[layout],
    nodes: scene.nodes.map((node) => {
      const box = node[layout];
      return { node, box, label: (layout === "narrow" && node.narrowLabel) || node.label, upright: box[3] > box[2] * 1.5 };
    }),
    edges,
    checkpoints,
    frames: scene.frames[layout],
    titles: scene.titles[layout],
  };
}
