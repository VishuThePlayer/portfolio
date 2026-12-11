import { edgeId, litAt, type Scene } from "./scene";

// Plays a scene's flows over the SVG that was drawn at build time. It owns no markup: it finds
// boxes, lines and checkpoints by their data attributes, sets their state (the colours are CSS)
// and moves one dot along the lines. One animation frame loop, which only runs while the diagram
// is playing, on screen and in a visible tab.

export type View = { flow: number; step: number };

export type Player = {
  /** Start or stop walking through the flows by itself. */
  setPlaying(playing: boolean): void;
  /** Whether the diagram can be seen; the loop stops while it can't. */
  setVisible(visible: boolean): void;
  /** Stand at one step, without travelling there. */
  show(view: View): void;
  /** Stand one step on (1) or back (-1). Past either end of a flow it carries on into the flow beside it. */
  step(offset: 1 | -1): void;
  destroy(): void;
};

const TRAVEL_MS = 700;
const DWELL_MS = 2100;
/** At the bar the dot waits, and then the tick appears this far into the wait. */
const GATE_DWELL_MS = 2800;
const APPROVE_AT = 0.6;
/** The dot fades in and out over this share of a line, so it never pops. */
const FADE = 0.18;

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

type Options = {
  /** Called whenever the diagram moves to another step. */
  onView: (view: View) => void;
  /** Called with a box's step when a visitor clicks the box. The caller decides what happens. */
  onPick: (view: View) => void;
};

export function createPlayer(root: HTMLElement, scene: Scene, { onView, onPick }: Options): Player {
  const gates = new Set(scene.nodes.filter((node) => node.kind === "gate").map((node) => node.id));
  const all = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector));
  const lengths = new WeakMap<SVGPathElement, number>();

  let view: View = { flow: 0, step: 0 };
  let arrived = true;
  let ticked = false;
  let elapsed = 0;
  let playing = false;
  let visible = true;
  let frame = 0;
  let last = 0;

  const flow = () => scene.flows[view.flow];
  const here = () => flow().steps[view.step].node;
  const cameFrom = () => (view.step > 0 ? flow().steps[view.step - 1].node : null);
  const hasNext = () => view.step < flow().steps.length - 1;

  // The drawing CSS is showing right now: the wide one or the narrow one.
  const shownSvg = () => all<SVGSVGElement>("svg[data-layout]").find((svg) => svg.getClientRects().length > 0);

  /** `approved` is how the checkpoint under the dot looks: null leaves it to where the flow stands. */
  function paint(approved: boolean | null = null) {
    const { nodes, edges } = litAt(flow(), view.step, arrived);
    for (const element of all<SVGGElement>("[data-node]")) element.dataset.state = nodes[element.dataset.node!] ?? "idle";
    for (const element of all<SVGGElement>("[data-edge]")) element.dataset.state = edges.has(element.dataset.edge!) ? "on" : "idle";

    // A checkpoint is ticked once this flow has gone through it.
    const steps = flow().steps;
    for (const element of all<SVGGElement>("[data-check]")) {
      const at = steps.findIndex((step, index) => index > 0 && gates.has(step.node) && steps[index - 1].node === element.dataset.check);
      const passed = at !== -1 && (view.step > at || (view.step === at && arrived && approved === true));
      element.dataset.state = passed ? "approved" : "idle";
    }
  }

  function hideDot() {
    for (const dot of all<SVGGElement>("[data-packet]")) dot.setAttribute("opacity", "0");
    for (const halo of all<SVGCircleElement>("[data-halo]")) halo.setAttribute("opacity", "0");
  }

  function moveDot(progress: number) {
    const svg = shownSvg();
    const from = cameFrom();
    const path = from && svg?.querySelector<SVGPathElement>(`[data-edge="${edgeId(from, here())}"] path`);
    const dot = svg?.querySelector<SVGGElement>("[data-packet]");
    if (!path || !dot) return;
    let length = lengths.get(path);
    if (length === undefined) lengths.set(path, (length = path.getTotalLength()));
    const point = path.getPointAtLength(length * easeInOut(progress));
    dot.setAttribute("transform", `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`);
    dot.setAttribute("opacity", Math.min(1, progress / FADE, (1 - progress) / FADE).toFixed(2));
  }

  /** The ring that breathes around a checkpoint while the flow waits there. */
  function pulse(progress: number) {
    const halo = shownSvg()?.querySelector<SVGCircleElement>(`[data-check="${cameFrom()}"] [data-halo]`);
    if (!halo) return;
    const beat = (progress * 2.5) % 1;
    halo.setAttribute("r", (7.5 + beat * 11).toFixed(1));
    halo.setAttribute("opacity", (0.9 * (1 - beat)).toFixed(2));
  }

  function stand(next: View, hasArrived: boolean) {
    view = next;
    arrived = hasArrived;
    ticked = false;
    elapsed = 0;
    hideDot();
    paint();
    onView(view);
  }

  function tick(now: number) {
    // A long gap means the tab was in the background; don't jump ahead to make up for it.
    elapsed += Math.min(now - last, 100);
    last = now;

    if (!arrived) {
      const progress = Math.min(elapsed / TRAVEL_MS, 1);
      moveDot(progress);
      if (progress === 1) {
        arrived = true;
        elapsed = 0;
        hideDot();
        paint();
      }
    } else {
      const waitsHere = gates.has(here()) && view.step > 0 && hasNext();
      const progress = elapsed / (waitsHere ? GATE_DWELL_MS : DWELL_MS);
      if (waitsHere) {
        if (progress < APPROVE_AT) pulse(progress / APPROVE_AT);
        else if (!ticked) {
          ticked = true;
          hideDot();
          paint(true);
        }
      }
      if (progress >= 1) {
        // On to the next step, travelling; or to the start of the next flow.
        if (hasNext()) stand({ flow: view.flow, step: view.step + 1 }, false);
        else stand({ flow: (view.flow + 1) % scene.flows.length, step: 0 }, true);
      }
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    const shouldRun = playing && visible;
    if (shouldRun && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  // Clicking a box stands the diagram there: in the flow being shown if it passes through the box, else in the first that does.
  function onClick(event: Event) {
    const id = (event.target as Element).closest<SVGGElement>("[data-node]")?.dataset.node;
    if (!id) return;
    const order = [view.flow, ...scene.flows.keys()];
    const found = order.find((index) => scene.flows[index].steps.some((step) => step.node === id));
    if (found === undefined) return;
    onPick({ flow: found, step: scene.flows[found].steps.findIndex((step) => step.node === id) });
  }

  root.addEventListener("click", onClick);
  for (const node of all<SVGGElement>("[data-node]")) node.style.cursor = "pointer";
  paint();

  return {
    setPlaying(next) {
      playing = next;
      sync();
    },
    setVisible(next) {
      visible = next;
      sync();
    },
    show(next) {
      stand(next, true);
    },
    step(offset) {
      const within = view.step + offset;
      if (within >= 0 && within < flow().steps.length) return stand({ flow: view.flow, step: within }, true);
      const beside = (view.flow + offset + scene.flows.length) % scene.flows.length;
      stand({ flow: beside, step: offset === 1 ? 0 : scene.flows[beside].steps.length - 1 }, true);
    },
    destroy() {
      cancelAnimationFrame(frame);
      frame = 0;
      root.removeEventListener("click", onClick);
      hideDot();
      for (const element of all<SVGGElement>("[data-node], [data-edge], [data-check]")) delete element.dataset.state;
      for (const node of all<SVGGElement>("[data-node]")) node.style.cursor = "";
    },
  };
}
