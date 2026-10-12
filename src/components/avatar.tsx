import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Mats as a memoji: navy cap, eyes peeking over a laptop that carries the tyldum.app mark. Drawn
 * rather than uploaded, so it ships with the app and needs no storage or extra request.
 * The tile stays dark in both themes, like the memoji it is drawn from; a ring keeps its
 * edge visible on a dark page.
 */
export function Avatar({ className }: { className?: string }) {
  // Several avatars can be on one page, and SVG ids are global to the document.
  const id = useId();
  const ref = (name: string) => `${id}-${name}`;

  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={cn("ring-border shrink-0 rounded-full ring-1", className)}
    >
      <defs>
        <clipPath id={ref("tile")}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
        <linearGradient id={ref("lid")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dadde2" />
          <stop offset="1" stopColor="#b2b7bf" />
        </linearGradient>
        <linearGradient id={ref("cap")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3e4f6c" />
          <stop offset="1" stopColor="#29354e" />
        </linearGradient>
        <radialGradient id={ref("skin")} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#f6d2b4" />
          <stop offset="1" stopColor="#e3ae8a" />
        </radialGradient>
      </defs>

      <g clipPath={`url(#${ref("tile")})`}>
        <rect width="64" height="64" fill="#16191f" />
        <path d="M6 64c2-9 12-14 26-14s24 5 26 14z" fill="#29354e" />

        {/* Ears, face and the hair showing below the cap. */}
        <ellipse cx="15.5" cy="35" rx="3.2" ry="4.2" fill="#e3ae8a" />
        <ellipse cx="48.5" cy="35" rx="3.2" ry="4.2" fill="#e3ae8a" />
        <path
          d="M16.5 27c0-6 7-10 15.5-10s15.5 4 15.5 10v13c0 6-7 9-15.5 9s-15.5-3-15.5-9z"
          fill={`url(#${ref("skin")})`}
        />
        <path d="M16.5 26.5h4l-1.2 7h-2.8z" fill="#7a4a2c" />
        <path d="M47.5 26.5h-4l1.2 7h2.8z" fill="#7a4a2c" />

        {/* The cap: crown with a seam and button, and the band of the brim. */}
        <path d="M14.5 27c0-10 7.5-16 17.5-16s17.5 6 17.5 16z" fill={`url(#${ref("cap")})`} />
        <path d="M32 11.4v12" stroke="#222d44" strokeWidth=".8" />
        <circle cx="32" cy="11.6" r="1.3" fill="#222d44" />
        <path
          d="M21 15.5c2.5-1.8 5.5-2.8 8.5-3.1"
          stroke="#5a6d8f"
          strokeWidth="1"
          fill="none"
          strokeLinecap="round"
          opacity=".7"
        />
        <path
          d="M14 26.2c5-2.2 11-3.2 18-3.2s13 1 18 3.2v2.3c-5-1.8-11-2.7-18-2.7s-13 .9-18 2.7z"
          fill="#1e283d"
        />

        {/* Brows and the wide-open eyes. */}
        <g stroke="#7a4a2c" strokeWidth="1.3" fill="none" strokeLinecap="round">
          <path d="M21.5 30.4c2-1.1 4.5-1.2 6.5-.4" />
          <path d="M42.5 30.4c-2-1.1-4.5-1.2-6.5-.4" />
        </g>
        {[25, 39].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="35.5" rx="4" ry="3.9" fill="#fff" />
            <circle cx={x} cy="35.8" r="2.6" fill="#5f97cf" />
            <circle cx={x} cy="35.8" r="1.25" fill="#10141b" />
            <circle cx={x + 0.9} cy="34.9" r=".6" fill="#fff" />
          </g>
        ))}
        <path
          d="M30.6 40.3c.9-.6 1.9-.6 2.8 0"
          stroke="#d19a76"
          strokeWidth=".9"
          fill="none"
          strokeLinecap="round"
        />

        {/* The laptop's lid, with the tyldum.app tee and ball where a logo would be. */}
        <rect x="11" y="40.8" width="42" height="26" rx="2.6" fill={`url(#${ref("lid")})`} />
        <rect x="11" y="40.8" width="42" height="1.1" rx=".55" fill="#eef0f3" />
        <g transform="translate(26 47.3) scale(.5)">
          <g
            fill="none"
            stroke="#8b939e"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14.62 6.01A7 7 0 1 1 9.38 6.01" opacity=".55" />
            <path d="M8.9 10.6c1 .9 2 1.2 3.1 1.2s2.1-.3 3.1-1.2M12 11.8v4.7" />
          </g>
          <circle cx="12" cy="8.1" r="1.5" fill="#8b939e" />
        </g>
      </g>
    </svg>
  );
}
