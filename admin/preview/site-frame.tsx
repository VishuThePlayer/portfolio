import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

// A frame that looks like the site. It is an empty document of its own, given the live site's
// stylesheets and font classes, with the preview drawn into it from here. Being a separate
// document matters: the site's phone and desktop layouts follow the width of the frame, not of
// the admin window around it.

type SiteStyles = { htmlClass: string; stylesheets: string[] };

let siteStyles: Promise<SiteStyles> | undefined;

// The home page's <head> says which stylesheets the current build uses; their names change with every build.
function loadSiteStyles(): Promise<SiteStyles> {
  siteStyles ??= fetch("/")
    .then((response) => response.text())
    .then((html) => {
      const page = new DOMParser().parseFromString(html, "text/html");
      return {
        htmlClass: page.documentElement.className,
        stylesheets: Array.from(page.querySelectorAll('link[rel="stylesheet"]'), (link) => link.getAttribute("href") ?? ""),
      };
    });
  return siteStyles;
}

type SiteFrameProps = { title: string; width?: number; theme?: "dark" | "light"; children: ReactNode };

export function SiteFrame({ title, width, theme = "dark", children }: SiteFrameProps) {
  const [frame, setFrame] = useState<HTMLIFrameElement | null>(null);
  const [mount, setMount] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const page = frame?.contentDocument;
    if (!page) return;
    let cancelled = false;

    loadSiteStyles().then(({ htmlClass, stylesheets }) => {
      if (cancelled) return;
      page.documentElement.className = htmlClass;
      for (const href of stylesheets) {
        const link = page.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        page.head.append(link);
      }
      page.body.className = "min-h-dvh font-sans";
      setMount(page.body);
    });

    return () => {
      cancelled = true;
    };
  }, [frame]);

  useEffect(() => {
    mount?.ownerDocument.documentElement.classList.toggle("dark", theme === "dark");
  }, [mount, theme]);

  return (
    <div className="site-frame">
      <iframe ref={setFrame} title={title} style={{ width: width ?? "100%" }} />
      {/* inert: the preview is for looking at. Its links and buttons do nothing. */}
      {mount && createPortal(<div inert>{children}</div>, mount)}
    </div>
  );
}
