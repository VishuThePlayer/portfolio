import { describe, expect, it } from "vitest";
import { renderMarkdown } from "../../../shared/markdown";
import { diagrams } from ".";
import { draw, roundedPath, route } from "./layout";
import { edgeId, layoutNames, litAt, splitAtDiagram, type Box } from "./scene";

const overlap = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

describe.each(Object.entries(diagrams))("the %s diagram", (_name, scene) => {
  const ids = scene.nodes.map((node) => node.id);

  it("names each box once", () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a line for every step a flow takes", () => {
    const lines = new Set(scene.edges.filter((edge) => !edge.tap).map((edge) => edgeId(edge.from, edge.to)));
    for (const flow of scene.flows) {
      expect(flow.steps.length).toBeGreaterThan(1);
      flow.steps.forEach((step, index) => {
        expect(ids).toContain(step.node);
        if (index > 0) expect(lines, `${flow.id}: ${flow.steps[index - 1].node} to ${step.node}`).toContain(edgeId(flow.steps[index - 1].node, step.node));
      });
    }
  });

  it("keeps each step's words short enough for the space a phone gives them", () => {
    for (const step of scene.flows.flatMap((flow) => flow.steps)) expect(step.text.length, step.text).toBeLessThanOrEqual(120);
  });

  describe.each(layoutNames)("drawn %s", (layout) => {
    const drawing = draw(scene, layout);
    const [width, height] = drawing.size;

    it("keeps every box inside the drawing and apart from the others", () => {
      drawing.nodes.forEach(({ node, box: [x, y, boxWidth, boxHeight] }, index) => {
        expect(x, node.id).toBeGreaterThanOrEqual(0);
        expect(y, node.id).toBeGreaterThanOrEqual(0);
        expect(x + boxWidth, node.id).toBeLessThanOrEqual(width);
        expect(y + boxHeight, node.id).toBeLessThanOrEqual(height);
        for (const other of drawing.nodes.slice(index + 1)) expect(overlap(drawing.nodes[index].box, other.box), `${node.id} and ${other.node.id}`).toBe(false);
      });
    });

    it("draws every line with real numbers, inside the drawing", () => {
      for (const edge of drawing.edges) {
        const numbers = Array.from(edge.path.matchAll(/-?\d+(\.\d+)?/g), ([text]) => Number(text));
        expect(edge.path).not.toMatch(/NaN|Infinity/);
        expect(Math.min(...numbers), edge.id).toBeGreaterThanOrEqual(0);
        expect(Math.max(...numbers), edge.id).toBeLessThanOrEqual(Math.max(width, height));
        expect(edge.head === null).toBe(edge.tap);
      }
    });

    it("puts a checkpoint inside the gate for each line that enters it", () => {
      const gates = drawing.nodes.filter(({ node }) => node.kind === "gate");
      const entering = scene.edges.filter((edge) => !edge.tap && gates.some(({ node }) => node.id === edge.to));
      expect(drawing.checkpoints.map((checkpoint) => checkpoint.id)).toEqual(entering.map((edge) => edge.from));
      for (const { at } of drawing.checkpoints) expect(gates.some(({ box }) => overlap(box, [at[0], at[1], 0.1, 0.1]))).toBe(true);
    });
  });
});

describe("route", () => {
  it("goes straight across between boxes in a row, in either direction", () => {
    expect(route([0, 0, 10, 10], [30, 0, 10, 10])).toEqual([[10, 5], [30, 5]]);
    expect(route([30, 0, 10, 10], [0, 0, 10, 10])).toEqual([[30, 5], [10, 5]]);
  });

  it("goes straight down or up between boxes in a column", () => {
    expect(route([0, 0, 10, 10], [0, 30, 10, 10])).toEqual([[5, 10], [5, 30]]);
    expect(route([0, 30, 10, 10], [0, 0, 10, 10])).toEqual([[5, 30], [5, 10]]);
  });

  it("turns one corner otherwise", () => {
    expect(route([0, 0, 10, 10], [30, 30, 10, 10])).toEqual([[10, 5], [35, 5], [35, 30]]);
  });
});

describe("roundedPath", () => {
  it("rounds a corner, and never by more than half of a short side", () => {
    expect(roundedPath([[0, 0], [20, 0], [20, 20]])).toBe("M0 0 L12 0 Q20 0 20 8 L20 20");
    expect(roundedPath([[0, 0], [20, 0], [20, 6]])).toBe("M0 0 L17 0 Q20 0 20 3 L20 6");
  });
});

describe("litAt", () => {
  const flow = { id: "f", name: "F", steps: ["a", "b", "c"].map((node) => ({ node, text: "" })) };

  it("lights what was passed and marks where the flow stands", () => {
    const { nodes, edges } = litAt(flow, 1);
    expect(nodes).toEqual({ a: "on", b: "now" });
    expect([...edges]).toEqual(["a-b"]);
  });

  it("lights the line but not the box while still travelling to it", () => {
    const { nodes, edges } = litAt(flow, 2, false);
    expect(nodes).toEqual({ a: "on", b: "on" });
    expect([...edges]).toEqual(["a-b", "b-c"]);
  });
});

describe("splitAtDiagram", () => {
  it("splits a body at the diagram's line", () => {
    expect(splitAtDiagram("One.\n\n<!-- diagram: asterick -->\n\nTwo.")).toEqual({ before: "One.\n\n", diagram: "asterick", after: "\n\nTwo." });
  });

  it("leaves a body without one whole", () => {
    expect(splitAtDiagram("One.\n\nTwo.")).toEqual({ before: "One.\n\nTwo.", diagram: null, after: "" });
  });

  it("ignores the words inside a sentence", () => {
    expect(splitAtDiagram("Write <!-- diagram: asterick --> to place it.").diagram).toBeNull();
  });
});

// The admin's preview renders the whole body in one go, diagram line included.
describe("a diagram line that reaches the Markdown renderer", () => {
  it("leaves nothing behind", async () => {
    const { html } = await renderMarkdown("One.\n\n<!-- diagram: asterick -->\n\nTwo.");
    expect(html).toBe("<p>One.</p>\n<p>Two.</p>");
  });
});
