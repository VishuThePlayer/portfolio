import { profile } from "@/content/profile";

// The hero cover. Shows your own GIF/video when `profile.bannerSrc` is set, otherwise an animated
// drawing of a request pipeline (client → gateway → Kafka → consumers → stores). Pure SVG + CSS,
// so it costs no JavaScript and follows the theme colours.
export function Banner() {
  return (
    <div className="relative aspect-[3/1] overflow-hidden rounded-2xl border border-border bg-subtle sm:aspect-[16/5]">
      {profile.bannerSrc ? <BannerMedia src={profile.bannerSrc} /> : <Pipeline />}
    </div>
  );
}

function BannerMedia({ src }: { src: string }) {
  const isVideo = /\.(webm|mp4)$/i.test(src);

  return (
    <>
      {isVideo ? (
        <video src={src} autoPlay loop muted playsInline className="size-full object-cover" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- static export serves images as-is
        <img src={src} alt="" className="size-full object-cover" />
      )}
      {/* Darken the bottom edge so the avatar that overlaps it stays readable. */}
      <div className="absolute inset-0 bg-gradient-to-t from-background/60 to-transparent" />
    </>
  );
}

type Node = { id: string; label: string; x: number; y: number; width: number };

const nodes: Node[] = [
  { id: "client", label: "client", x: 30, y: 82, width: 64 },
  { id: "gateway", label: "gateway", x: 140, y: 82, width: 76 },
  { id: "kafka", label: "kafka", x: 262, y: 70, width: 84 },
  { id: "worker-1", label: "alerts", x: 400, y: 28, width: 72 },
  { id: "worker-2", label: "exports", x: 400, y: 82, width: 72 },
  { id: "worker-3", label: "chat", x: 400, y: 136, width: 72 },
  { id: "postgres", label: "postgres", x: 530, y: 55, width: 80 },
  { id: "redis", label: "redis", x: 530, y: 110, width: 80 },
];

const NODE_HEIGHT = 30;

// Each edge is a path the packets travel along, so the ids are referenced by <mpath>.
const edges = [
  { id: "e-client-gateway", d: "M94 97 H140" },
  { id: "e-gateway-kafka", d: "M216 97 H262" },
  { id: "e-kafka-w1", d: "M346 90 C 372 90, 374 43, 400 43" },
  { id: "e-kafka-w2", d: "M346 97 H400" },
  { id: "e-kafka-w3", d: "M346 104 C 372 104, 374 151, 400 151" },
  { id: "e-w1-postgres", d: "M472 43 C 500 43, 502 70, 530 70" },
  { id: "e-w2-postgres", d: "M472 97 C 500 97, 502 70, 530 70" },
  { id: "e-w2-redis", d: "M472 97 C 500 97, 502 125, 530 125" },
  { id: "e-w3-redis", d: "M472 151 C 500 151, 502 125, 530 125" },
];

// Which edges carry a packet, how long each trip takes, and when it starts.
const packets = [
  { edge: "e-client-gateway", duration: 1.6, delay: 0 },
  { edge: "e-gateway-kafka", duration: 1.6, delay: 0.8 },
  { edge: "e-kafka-w1", duration: 2.2, delay: 1.4 },
  { edge: "e-kafka-w2", duration: 1.8, delay: 1.7 },
  { edge: "e-kafka-w3", duration: 2.4, delay: 2.1 },
  { edge: "e-w1-postgres", duration: 2, delay: 2.6 },
  { edge: "e-w2-redis", duration: 2, delay: 3 },
  { edge: "e-w3-redis", duration: 2.2, delay: 3.3 },
  { edge: "e-w2-postgres", duration: 2, delay: 3.8 },
];

function Pipeline() {
  return (
    <>
      {/* Blueprint dot grid with a soft accent glow behind the diagram. */}
      <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px]" />
      <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_65%_40%,color-mix(in_oklab,var(--accent)_16%,transparent),transparent)]" />

      <svg
        viewBox="0 0 640 200"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="absolute inset-0 size-full font-mono"
      >
        <defs>
          {edges.map((edge) => (
            <path key={edge.id} id={edge.id} d={edge.d} />
          ))}
        </defs>

        {edges.map((edge) => (
          <use key={edge.id} href={`#${edge.id}`} className="pipeline-edge" fill="none" stroke="var(--muted)" strokeOpacity="0.5" />
        ))}

        {nodes.map((node) => (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width={node.width}
              height={NODE_HEIGHT}
              rx="8"
              fill="var(--background)"
              stroke="var(--border)"
            />
            <text
              x={node.x + node.width / 2}
              y={node.y + NODE_HEIGHT / 2}
              dominantBaseline="central"
              textAnchor="middle"
              fontSize="10"
              fill="var(--muted)"
            >
              {node.label}
            </text>
          </g>
        ))}

        {packets.map((packet) => (
          <circle key={packet.edge} r="2.5" fill="var(--accent)" className="pipeline-packet" opacity="0">
            <animateMotion dur={`${packet.duration}s`} begin={`${packet.delay}s`} repeatCount="indefinite">
              <mpath href={`#${packet.edge}`} />
            </animateMotion>
            {/* Fade in at the start of the edge and out at the end, so packets never pop. */}
            <animate
              attributeName="opacity"
              values="0;1;1;0"
              keyTimes="0;0.15;0.85;1"
              dur={`${packet.duration}s`}
              begin={`${packet.delay}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      </svg>

      <p className="absolute right-3 bottom-2.5 flex items-center gap-1.5 font-mono text-[10px] text-muted">
        <span className="size-1.5 rounded-full bg-accent" />
        all systems nominal
      </p>
    </>
  );
}
