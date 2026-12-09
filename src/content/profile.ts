// Everything the site says about you lives in this file. Edit here, not in the components.

import type { CoverName } from "@/components/project-cover";

export const profile = {
  name: "Vitthal Bissa",
  handle: "VishuThePlayer",
  role: "Software Engineer",
  location: "Bengaluru, India",
  email: "vishubissa.s@gmail.com",
  siteUrl: "https://vishuu.com",
  available: true,
  headline: "I build backends that stay up and products people pay for.",
  // Phrases that rotate after "building" under your name.
  roles: ["backends that stay up", "Kafka event pipelines", "an AI API gateway", "deploys you can repeat"],
  // Drop a photo in public/ (e.g. public/avatar.jpg) and set this to "/avatar.jpg". Empty shows your initials.
  avatarUrl: "",
  // Drop a GIF or video in public/ (e.g. public/banner.webm) and set this to "/banner.webm".
  // Empty shows the animated pipeline drawing instead.
  bannerSrc: "",
  about: [
    "Software engineer working mostly in Node.js and TypeScript. I've built healthcare and insurance platforms, deployment pipelines and monitoring, and shipped an AI API gateway that has paying customers.",
    "Right now I'm at Zmed Healthcare, working on real-time messaging and the operations tooling behind it. Outside work I build AI tools and grind DSA problems.",
  ],
  // Put a copy of your resume at public/resume.pdf (without your phone number), then set this to "/resume.pdf".
  resumeUrl: "",
} as const;

export type SocialName = "github" | "linkedin" | "x" | "leetcode" | "codeforces" | "email";

export const socials: { name: SocialName; label: string; href: string }[] = [
  { name: "github", label: "GitHub", href: "https://github.com/VishuThePlayer" },
  { name: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/in/vitthal-bissa/" },
  // Add your X account here once you have the handle:
  // { name: "x", label: "X", href: "https://x.com/your_handle" },
  { name: "leetcode", label: "LeetCode", href: "https://leetcode.com/u/vimshu/" },
  { name: "codeforces", label: "Codeforces", href: "https://codeforces.com/profile/HighSylvie" },
  { name: "email", label: "Email", href: "mailto:vishubissa.s@gmail.com" },
];

export const stack = [
  "TypeScript",
  "Node.js",
  "Express",
  "React",
  "Next.js",
  "Tailwind CSS",
  "PostgreSQL",
  "Redis",
  "MongoDB",
  "Kafka",
  "Docker",
  "AWS",
  "Nginx",
  "GitHub Actions",
  "Prometheus",
  "Grafana",
  "Python",
  "C++",
];

export type Job = {
  company: string;
  role: string;
  period: string;
  place: string;
  points: string[];
};

export const experience: Job[] = [
  {
    company: "Zmed Healthcare",
    role: "Software Engineer",
    period: "Aug 2026 – Present",
    place: "Bengaluru · On-site",
    points: [
      "Set up Docker Swarm deployments with an end-to-end CI/CD pipeline for repeatable production releases.",
      "Built parts of zChats, a real-time healthcare messaging platform with a Kafka-driven engine for critical patient alerts.",
      "Added Prometheus, Grafana and Loki monitoring, cutting incident detection time by 60%.",
      "Built a configurable data export platform with scheduled CSV emails, cutting manual reporting by 40%.",
    ],
  },
  {
    company: "Rootz Tech",
    role: "Software Developer",
    period: "Dec 2025 – Aug 2026",
    place: "Bengaluru · On-site",
    points: [
      "Moved a legacy insurance CRM to hexagonal architecture so the core logic has no database or auth dependencies.",
      "Built the backend APIs for policies, endorsements, claims and customer management.",
      "Shipped full-stack CRM features, including reporting dashboards for the operations team.",
    ],
  },
];

export type Project = {
  name: string;
  /** Which drawing from components/project-cover.tsx to show on the card. */
  cover: CoverName;
  summary: string;
  tags: string[];
  live?: string;
  source?: string;
  status?: string;
};

export const projects: Project[] = [
  {
    name: "BoltBayAI",
    cover: "gateway",
    summary:
      "One API for every AI model, with auth, per-customer rate limits in Redis and usage tracking. In production with paying customers.",
    tags: ["TypeScript", "Express", "PostgreSQL", "Redis"],
    live: "https://theboltbay.com/",
  },
  {
    name: "Jarvis",
    cover: "terminal",
    summary:
      "An AI assistant runtime you can talk to from the terminal, an HTTP API or Telegram, with streaming, long-term memory and tool routing.",
    tags: ["TypeScript", "Node.js", "PostgreSQL", "OpenAI"],
    source: "https://github.com/VishuThePlayer/jarvis",
  },
  {
    name: "Applyer",
    cover: "jobs",
    summary:
      "A local-first job search agent. It pulls fresh jobs straight from company career systems, scores fit and fills applications in your own browser through a Chrome extension.",
    tags: ["Next.js", "Hono", "Chrome extension", "LLM agents"],
    status: "In progress",
  },
];

export const education = {
  school: "CMR University",
  degree: "B.Tech, Computer Science and Engineering",
  period: "2022 – 2026",
  note: "CGPA 8.49",
};

export const achievements = [
  "205+ DSA problems solved on LeetCode",
  "Winner, Ice Breaker Python Coding Challenge, CMR University (2023)",
];
