import { SystemDiagramLive } from "@/components/system-diagram-live";
import { diagrams, type DiagramName } from "@/lib/diagram";
import { draw, type DrawnNode, type Drawing } from "@/lib/diagram/layout";
import { layoutNames, nodeTag, type LayoutName, type Scene } from "@/lib/diagram/scene";

// A project's system design, drawn as SVG when the site is built: once for wide screens and once,
// laid out differently, for narrow ones. The drawing is complete without JavaScript. On top of it
// the browser fetches a small player (see system-diagram-live.tsx) that walks through the flows.
// The drawing is decoration to assistive technology; the same flows are written out underneath.
// The boxes and lines repeat many times, so their look is a few rules in globals.css (.diagram).

export function SystemDiagram({ name }: { name: DiagramName }) {
  const scene = diagrams[name];

  return (
    <figure className="my-10">
      <div data-diagram={name} className="relative overflow-hidden rounded-2xl border border-border bg-subtle/60">
        {/* The banner's dot grid and soft glow, so the diagram reads as part of the same site. */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_80%_45%,color-mix(in_oklab,var(--accent)_12%,transparent),transparent)]" />

        {layoutNames.map((layout) => (
          <Drawn key={layout} layout={layout} drawing={draw(scene, layout)} />
        ))}

        <div className="relative border-t border-border bg-background/70 px-4 py-3.5 sm:px-5">
          <SystemDiagramLive name={name} />
        </div>
      </div>

      <figcaption className="mt-3 text-sm leading-relaxed text-muted">
        {scene.caption}
        <TextVersion scene={scene} />
      </figcaption>
    </figure>
  );
}

// The narrow drawing is shown smaller than it is drawn, so its type is set a little larger to stay readable on a phone.
const type: Record<LayoutName, { label: number; tag: number; small: number }> = {
  wide: { label: 11.5, tag: 8.5, small: 8.5 },
  narrow: { label: 12, tag: 9.5, small: 9.5 },
};

// Which drawing shows is decided by CSS alone, so it is right before any script runs.
const shownAt: Record<LayoutName, string> = { wide: "hidden md:block", narrow: "mx-auto max-w-[26rem] md:hidden" };

function Drawn({ layout, drawing }: { layout: LayoutName; drawing: Drawing }) {
  const [width, height] = drawing.size;
  const hatch = `diagram-hatch-${layout}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      data-layout={layout}
      aria-hidden="true"
      className={`diagram relative w-full font-mono select-none ${shownAt[layout]}`}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id={hatch} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V7" className="stroke-accent/20" strokeWidth="2" />
        </pattern>
      </defs>

      {drawing.frames.map(([x, y, frameWidth, frameHeight]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={frameWidth} height={frameHeight} rx="14" className="fill-background/50 stroke-muted/25" strokeDasharray="1 5" />
      ))}
      {drawing.titles.map((title) => (
        <text key={title.text} x={title.at[0]} y={title.at[1]} fontSize={type[layout].small} letterSpacing="0.08em" className="fill-muted">
          {title.text}
        </text>
      ))}

      {drawing.edges.map((edge) =>
        edge.tap ? (
          <path key={edge.id} d={edge.path} className="stroke-accent/50" strokeWidth="1.25" strokeDasharray="1.5 4" />
        ) : (
          <g key={edge.id} data-edge={edge.id} className="diagram-edge">
            <path d={edge.path} />
            <polygon points={edge.head ?? ""} />
          </g>
        ),
      )}

      {drawing.nodes.map((drawn) => (
        <NodeShape key={drawn.node.id} drawn={drawn} hatch={hatch} sizes={type[layout]} />
      ))}

      {drawing.checkpoints.map(({ id, at: [x, y] }) => (
        <g key={id} data-check={id} transform={`translate(${x} ${y})`} className="group/check">
          <circle data-halo r="7.5" className="stroke-accent" strokeWidth="2" opacity="0" />
          <circle r="7.5" strokeWidth="1.5" className="fill-background stroke-accent transition-colors duration-300 group-data-[state=approved]/check:fill-accent" />
          <circle r="2.25" className="fill-accent transition-opacity duration-300 group-data-[state=approved]/check:opacity-0" />
          <path d="M-3.4 0.3 l2.3 2.4 l4.4 -4.9" strokeWidth="1.75" className="stroke-background opacity-0 transition-opacity duration-300 group-data-[state=approved]/check:opacity-100" />
        </g>
      ))}

      {/* What travels along the lines. The player moves it; without the player it stays hidden. */}
      <g data-packet opacity="0">
        <circle r="9" className="fill-accent/25" />
        <circle r="3.5" className="fill-accent" />
      </g>
    </svg>
  );
}

function NodeShape({ drawn, hatch, sizes }: { drawn: DrawnNode; hatch: string; sizes: (typeof type)[LayoutName] }) {
  const { node, label, upright } = drawn;
  const [x, y, width, height] = drawn.box;
  const middleX = x + width / 2;
  const middleY = y + height / 2;
  const turned = upright ? `rotate(-90 ${middleX} ${middleY})` : undefined;

  if (node.kind === "bus") {
    return (
      <g>
        <rect x={x} y={y} width={width} height={height} rx={Math.min(width, height) / 2} className="fill-[color-mix(in_oklab,var(--accent)_9%,var(--background))] stroke-accent/50" strokeWidth="1" />
        <text x={middleX} y={middleY} transform={turned} textAnchor="middle" fontSize={sizes.small + 0.5} className="fill-muted">
          {label}
        </text>
      </g>
    );
  }

  if (node.kind === "gate") {
    return (
      <g data-node={node.id} className="group/node">
        <rect x={x} y={y} width={width} height={height} rx="12" className="fill-background" />
        <rect x={x} y={y} width={width} height={height} rx="12" className="fill-accent opacity-0 transition-opacity duration-300 group-data-[state=now]/node:opacity-15" />
        <rect x={x} y={y} width={width} height={height} rx="12" fill={`url(#${hatch})`} />
        <rect x={x} y={y} width={width} height={height} rx="12" strokeWidth="1.75" className="stroke-accent/80 transition-colors duration-300 group-data-[state=now]/node:stroke-accent" />
        {/* A plate behind the words keeps them clear of the hatching. */}
        <g transform={turned}>
          <rect x={middleX - 56} y={middleY - 10} width="112" height="20" rx="10" className="fill-background" />
          <text x={middleX} y={middleY} textAnchor="middle" fontSize="9.5" fontWeight="600" letterSpacing="0.12em" className="fill-accent">
            {label.toUpperCase()}
          </text>
        </g>
      </g>
    );
  }

  const tag = nodeTag(node);
  const stacked = height >= 40;
  return (
    <g data-node={node.id}>
      <rect x={x} y={y} width={width} height={height} rx="9" strokeDasharray={node.kind === "outside" ? "3 3.5" : undefined} className="diagram-box" />
      <text
        x={stacked || !tag ? middleX : x + 11}
        y={stacked && tag ? y + 18 : middleY}
        textAnchor={stacked || !tag ? "middle" : "start"}
        fontSize={sizes.label}
        className="fill-foreground"
      >
        {label}
      </text>
      {tag && (
        <text
          x={stacked ? middleX : x + width - 10}
          y={stacked ? y + 32 : middleY + 0.5}
          textAnchor={stacked ? "middle" : "end"}
          fontSize={sizes.tag}
          className={node.kind === "model" ? "fill-accent" : "fill-muted"}
        >
          {tag}
        </text>
      )}
    </g>
  );
}

// The same walks in words, for screen readers, for visitors without JavaScript and for anyone
// who would rather read than watch.
function TextVersion({ scene }: { scene: Scene }) {
  const labels = new Map(scene.nodes.map((node) => [node.id, node.label]));

  return (
    <details className="mt-2">
      <summary className="w-fit cursor-pointer font-mono text-xs underline decoration-accent underline-offset-4 hover:text-foreground">
        Read the diagram as text
      </summary>
      {scene.flows.map((flow) => (
        <div key={flow.id} className="mt-4">
          <p className="font-medium text-foreground">{flow.name}</p>
          <ol className="mt-1.5 list-decimal space-y-1 pl-5">
            {flow.steps.map((step) => (
              <li key={step.node}>
                <span className="text-foreground">{labels.get(step.node)}.</span> {step.text}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </details>
  );
}
