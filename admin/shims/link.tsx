import type { AnchorHTMLAttributes } from "react";

// Stands in for next/link inside the admin's preview, where there is no Next router.
export default function Link(props: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a {...props} />;
}
