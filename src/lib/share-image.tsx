import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// Share cards (the preview image X, LinkedIn and others show for a link), rendered at build time.
// Every card uses the same frame: dark background, title in the site's serif, a mono line
// above and the domain below. Colours are fixed to the dark theme, since an image can't switch.

export const shareImageSize = { width: 1200, height: 630 };
export const shareImageType = "image/png";

const COLORS = { background: "#0b0b0a", foreground: "#f5f5f4", muted: "#a8a29e", accent: "#34d399" };

const fontFile = (pkg: string, file: string) =>
  readFile(path.join(process.cwd(), "node_modules", "@fontsource", pkg, "files", file));

type ShareCardProps = {
  eyebrow: string;
  title: string;
  subtitle?: string;
  domain: string;
};

export async function renderShareCard({ eyebrow, title, subtitle, domain }: ShareCardProps) {
  const [serif, mono] = await Promise.all([
    fontFile("fraunces", "fraunces-latin-400-italic.woff"),
    fontFile("geist-mono", "geist-mono-latin-400-normal.woff"),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: COLORS.background,
          color: COLORS.foreground,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Geist Mono", fontSize: 26, color: COLORS.muted }}>
          <div style={{ width: 14, height: 14, borderRadius: 999, backgroundColor: COLORS.accent }} />
          {eyebrow}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontFamily: "Fraunces", fontStyle: "italic", fontSize: title.length > 40 ? 76 : 96, lineHeight: 1.05 }}>
            {title}
          </div>
          {subtitle && (
            <div style={{ fontFamily: "Geist Mono", fontSize: 28, lineHeight: 1.4, color: COLORS.muted, maxWidth: 980 }}>
              {subtitle}
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "Geist Mono", fontSize: 26, color: COLORS.muted }}>
          <span>{domain}</span>
          <span style={{ color: COLORS.accent }}>→</span>
        </div>
      </div>
    ),
    {
      ...shareImageSize,
      fonts: [
        { name: "Fraunces", data: serif, style: "italic", weight: 400 },
        { name: "Geist Mono", data: mono, style: "normal", weight: 400 },
      ],
    },
  );
}

// "https://vishuu.com" -> "vishuu.com"
export const domainOf = (siteUrl: string) => new URL(siteUrl).host;
