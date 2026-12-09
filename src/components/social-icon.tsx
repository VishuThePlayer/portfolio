import { Mail } from "lucide-react";
import { siCodeforces, siGithub, siLeetcode, siX } from "simple-icons";
import type { SocialName } from "@/lib/content/schema";

const brandPaths = {
  github: siGithub.path,
  x: siX.path,
  leetcode: siLeetcode.path,
  codeforces: siCodeforces.path,
};

export function SocialIcon({ name, className = "size-4" }: { name: SocialName; className?: string }) {
  if (name === "email") return <Mail className={className} aria-hidden="true" />;
  if (name === "linkedin") return <LinkedInIcon className={className} />;

  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d={brandPaths[name]} />
    </svg>
  );
}

// simple-icons dropped the LinkedIn logo, so this is a plain "in" badge drawn by hand.
function LinkedInIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" strokeLinecap="round" />
    </svg>
  );
}
