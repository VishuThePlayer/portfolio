import type { ReactNode } from "react";

// Hand-built SVG schematics, one per project, drawn on a blueprint grid.
// Strokes use the theme colours, so the covers work in light and dark mode.

export type CoverName = "gateway" | "terminal" | "jobs";

export function ProjectCover({ name, className = "" }: { name: CoverName; className?: string }) {
  const art = { gateway: <GatewayArt />, terminal: <TerminalArt />, jobs: <JobsArt /> }[name];

  return (
    <div className={`relative aspect-[16/9] overflow-hidden border-b border-border bg-subtle ${className}`}>
      <div className="absolute inset-0 bg-[linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:24px_24px]" />
      <svg
        viewBox="0 0 320 180"
        aria-hidden="true"
        className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-[1.03]"
        fill="none"
        stroke="var(--foreground)"
        strokeOpacity="0.7"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {art}
      </svg>
    </div>
  );
}

function Label({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <text x={x} y={y} fontSize="9" fill="var(--muted)" stroke="none" className="font-mono">
      {children}
    </text>
  );
}

// BoltBayAI: many model providers converge into one gateway, one clean line out to your app.
function GatewayArt() {
  const providers = [30, 60, 90, 120, 150];

  return (
    <>
      {providers.map((y) => (
        <g key={y}>
          <circle cx="40" cy={y} r="6" fill="var(--background)" />
          <path d={`M46 ${y} C 90 ${y}, 100 90, 132 90`} strokeOpacity="0.35" />
        </g>
      ))}
      <Label x={22} y={174}>
        models
      </Label>

      <rect x="132" y="66" width="64" height="48" rx="8" fill="var(--background)" />
      <circle cx="158" cy="88" r="5" />
      <path d="M163 88 H176 M172 88 V94" />
      <Label x={142} y={128}>
        gateway
      </Label>

      {/* Rate-limit meter: three of five bars used. */}
      {[0, 1, 2, 3, 4].map((bar) => (
        <rect
          key={bar}
          x={140 + bar * 10}
          y="40"
          width="6"
          height="14"
          rx="1.5"
          fill={bar < 3 ? "var(--accent)" : "var(--background)"}
          stroke={bar < 3 ? "none" : undefined}
        />
      ))}

      <path d="M196 90 H260" stroke="var(--accent)" strokeOpacity="1" strokeWidth="1.75" />
      <rect x="260" y="74" width="44" height="32" rx="6" fill="var(--background)" />
      <Label x={265} y={124}>
        your app
      </Label>
    </>
  );
}

// Jarvis: one assistant reachable from three channels.
function TerminalArt() {
  const channels = ["cli", "http", "telegram"];

  return (
    <>
      <rect x="40" y="30" width="200" height="120" rx="10" fill="var(--background)" />
      <path d="M40 52 H240" strokeOpacity="0.35" />
      {[56, 68, 80].map((x) => (
        <circle key={x} cx={x} cy="41" r="3" strokeOpacity="0.5" />
      ))}

      <text x="56" y="80" fontSize="11" fill="var(--accent)" stroke="none" className="font-mono">
        {">"} remind me at 10am
      </text>
      <text x="56" y="100" fontSize="11" fill="var(--muted)" stroke="none" className="font-mono">
        done, saved to memory.
      </text>
      <text x="56" y="120" fontSize="11" fill="var(--accent)" stroke="none" className="font-mono">
        {">"}
      </text>
      <rect x="68" y="111" width="6" height="11" fill="var(--accent)" stroke="none" className="animate-pulse" />

      {channels.map((channel, index) => (
        <g key={channel}>
          <rect x="248" y={44 + index * 34} width="64" height="22" rx="11" fill="var(--background)" />
          <Label x={258} y={58 + index * 34}>
            {channel}
          </Label>
        </g>
      ))}
    </>
  );
}

// Applyer: job rows with fit-score bars, the best match ticked.
function JobsArt() {
  const rows = [
    { score: 91, best: true },
    { score: 82, best: false },
    { score: 64, best: false },
  ];

  return (
    <>
      <rect x="40" y="22" width="240" height="140" rx="10" fill="var(--background)" />
      <path d="M40 42 H280" strokeOpacity="0.35" />
      <rect x="90" y="28" width="140" height="8" rx="4" strokeOpacity="0.35" />

      {rows.map((row, index) => {
        const y = 56 + index * 34;
        return (
          <g key={row.score}>
            <rect x="56" y={y} width="16" height="16" rx="4" fill={row.best ? "var(--accent)" : "var(--background)"} stroke={row.best ? "none" : undefined} />
            {row.best && <path d={`M60 ${y + 8} l3 3 l6 -6`} stroke="var(--background)" strokeOpacity="1" strokeWidth="1.75" />}
            <rect x="84" y={y + 2} width="90" height="5" rx="2.5" strokeOpacity="0.4" />
            <rect x="84" y={y + 11} width="120" height="4" rx="2" fill="var(--subtle)" stroke="none" />
            <rect x="84" y={y + 11} width={(row.score / 100) * 120} height="4" rx="2" fill={row.best ? "var(--accent)" : "var(--muted)"} stroke="none" />
            <Label x={214} y={y + 15}>
              {`${row.score}% fit`}
            </Label>
          </g>
        );
      })}
    </>
  );
}
