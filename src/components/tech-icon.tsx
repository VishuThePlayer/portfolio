import { Cloud } from "lucide-react";
import {
  siApachekafka,
  siClaude,
  siCplusplus,
  siCursor,
  siDocker,
  siExpress,
  siGit,
  siGithub,
  siGithubactions,
  siGrafana,
  siMongodb,
  siNextdotjs,
  siNginx,
  siNodedotjs,
  siPostgresql,
  siPostman,
  siPrometheus,
  siPython,
  siReact,
  siRedis,
  siTailwindcss,
  siTypescript,
  type SimpleIcon,
} from "simple-icons";

const icons: Record<string, SimpleIcon> = {
  TypeScript: siTypescript,
  "Node.js": siNodedotjs,
  Express: siExpress,
  React: siReact,
  "Next.js": siNextdotjs,
  "Tailwind CSS": siTailwindcss,
  PostgreSQL: siPostgresql,
  Redis: siRedis,
  MongoDB: siMongodb,
  Kafka: siApachekafka,
  Docker: siDocker,
  Nginx: siNginx,
  "GitHub Actions": siGithubactions,
  Prometheus: siPrometheus,
  Grafana: siGrafana,
  Python: siPython,
  "C++": siCplusplus,
  Claude: siClaude,
  Cursor: siCursor,
  Git: siGit,
  GitHub: siGithub,
  Postman: siPostman,
};

// These brand colours are black or nearly black, so they'd vanish on the dark theme.
const DARK_BRANDS = new Set(["Express", "Next.js", "Kafka", "Cursor", "GitHub"]);

export function TechIcon({ name, className = "size-3.5" }: { name: string; className?: string }) {
  const icon = icons[name];
  // simple-icons has no AWS logo (removed for trademark reasons), so use a generic cloud.
  if (!icon) return <Cloud className={className} aria-hidden="true" />;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={DARK_BRANDS.has(name) ? undefined : { color: `#${icon.hex}` }}
    >
      <path d={icon.path} />
    </svg>
  );
}
