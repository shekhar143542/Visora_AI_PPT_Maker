import React from "react";
import type { Theme } from "@/lib/types";
import type { Palette } from "@/lib/deck/palette";

/** The signature artwork of a theme, drawn behind every slide. Quiet, and kept near the edges. */
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const art = (kind: NonNullable<Theme["decor"]>, p: Palette): React.ReactNode => {
  const a = p.accent;
  switch (kind) {
    case "rings": return <g fill="none" stroke={a} strokeWidth="1.5">{range(7).map((i) => <circle key={i} cx="1230" cy="60" r={70 + i * 46} opacity={0.34 - i * 0.04} />)}</g>;
    case "dots": return <g fill={a}>{range(9).flatMap((r) => range(13).map((c) => <circle key={`${r}-${c}`} cx={960 + c * 26} cy={24 + r * 26} r={3.2} opacity={Math.max(0.04, 0.4 - (12 - c) * 0.025 - r * 0.03)} />))}</g>;
    case "grid": return <g stroke={p.text} strokeWidth="1" opacity="0.055">{range(33).map((i) => <line key={`v${i}`} x1={i * 40} x2={i * 40} y1="0" y2="720" />)}{range(19).map((i) => <line key={`h${i}`} y1={i * 40} y2={i * 40} x1="0" x2="1280" />)}</g>;
    case "waves": return <g fill="none" stroke={a} strokeWidth="1.6">{range(8).map((i) => <path key={i} d={`M0 ${684 + i * 9} C 320 ${650 + i * 10}, 520 ${724 + i * 5}, 820 ${684 + i * 8} S 1180 ${646 + i * 10}, 1280 ${668 + i * 9}`} opacity={0.36 - i * 0.035} />)}</g>;
    case "glow": return <>
      <defs><radialGradient id={`gl-${a.slice(1)}`}><stop offset="0" stopColor={a} stopOpacity="0.36" /><stop offset="1" stopColor={a} stopOpacity="0" /></radialGradient></defs>
      <circle cx="1200" cy="20" r="460" fill={`url(#gl-${a.slice(1)})`} /><circle cx="40" cy="720" r="360" fill={`url(#gl-${a.slice(1)})`} opacity="0.6" />
    </>;
    case "frame": return <g fill="none" stroke={a}><rect x="10" y="10" width="1260" height="700" strokeWidth="1.5" opacity="0.6" /><rect x="16" y="16" width="1248" height="688" strokeWidth="0.75" opacity="0.4" /></g>;
    case "bar": return <><rect width="14" height="720" fill={a} /><rect x="20" width="3" height="720" fill={a} opacity="0.35" /></>;
    case "corner": return <g fill={a}><path d="M1280 0 V210 L1070 0 Z" opacity="0.9" /><path d="M1280 230 V320 L960 0 H1050 Z" opacity="0.28" /><path d="M0 720 V610 L110 720 Z" opacity="0.5" /></g>;
    case "blobs": return <g fill={a}><path d="M1010 0 C1030 110 1120 90 1160 160 S1230 250 1280 230 V0 Z" opacity="0.16" /><path d="M1110 0 C1120 70 1190 60 1210 110 S1250 160 1280 150 V0 Z" opacity="0.26" /><path d="M0 560 C80 560 90 640 170 640 S250 700 260 720 H0 Z" opacity="0.14" /></g>;
    case "lines": return <g stroke={a} strokeWidth="2">{range(12).map((i) => <line key={i} x1={1010 + i * 26} y1="-10" x2={1290 + i * 26} y2="270" opacity={0.1 + i * 0.022} />)}</g>;
    case "topo": return <g fill="none" stroke={a} strokeWidth="1.3" opacity="0.42">{range(6).map((i) => <path key={i} transform={`translate(1130 95) scale(${0.45 + i * 0.32}) translate(-1130 -95)`} d="M1010 95 C1000 20 1090 -25 1150 5 S1265 40 1245 110 S1160 190 1100 172 S1020 160 1010 95 Z" vectorEffect="non-scaling-stroke" />)}</g>;
    case "memphis": return <g><circle cx="1190" cy="70" r="34" fill={a} opacity="0.85" /><circle cx="1096" cy="42" r="14" fill="none" stroke={p.chart[3]} strokeWidth="6" /><rect x="1212" y="140" width="34" height="34" fill={p.chart[4]} transform="rotate(20 1229 157)" /><path d="M1010 30 l14 14 l14 -14 l14 14 l14 -14" fill="none" stroke={p.chart[5]} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M36 668 l30 -34 l16 44 Z" fill={p.chart[3]} /><circle cx="116" cy="684" r="9" fill={p.chart[5]} /></g>;
    case "sun": return <g><circle cx="1180" cy="720" r="190" fill={a} opacity="0.14" /><circle cx="1180" cy="720" r="130" fill={a} opacity="0.18" /><circle cx="1180" cy="720" r="74" fill={a} opacity="0.4" /></g>;
    case "circuit": return <g fill="none" stroke={a} strokeWidth="2" opacity="0.4"><path d="M1280 60 H1160 L1120 100 H1040" /><path d="M1280 110 H1190 L1140 160 V210" /><path d="M1280 170 H1230 L1200 200 V270" /><path d="M0 660 H90 L120 690 H210" />{[[1040, 100], [1140, 210], [1200, 270], [210, 690]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="6" fill={p.bg} />)}</g>;
    case "leaf": return <g fill={a} opacity="0.22"><path d="M1280 0 C1180 20 1110 90 1090 200 C1190 190 1262 130 1280 40 Z" /><path d="M1280 150 C1220 170 1180 220 1176 290 C1236 280 1272 244 1280 196 Z" /><path d="M0 720 C16 650 70 604 150 600 C140 670 92 712 24 720 Z" /></g>;
    case "deco": return <g fill="none" stroke={a} strokeWidth="2" opacity="0.65">{range(4).map((i) => <path key={i} d={`M${1280 - 34 - i * 26} 0 V${34 + i * 26} H1280`} />)}{range(4).map((i) => <path key={`b${i}`} d={`M${34 + i * 26} 720 V${686 - i * 26} H0`} />)}</g>;
    case "stars": return <g fill={p.text}>{range(70).map((i) => { const x = (i * 389) % 1280; const y = (i * 227) % 720; return <circle key={i} cx={x} cy={y} r={i % 9 === 0 ? 2.2 : 1.1} opacity={0.14 + (i % 5) * 0.08} />; })}</g>;
    case "split": return <path d="M940 0 H1280 V720 H820 Z" fill={a} opacity="0.07" />;
  }
};

export const ThemeDecor: React.FC<{ theme: Theme; palette: Palette; thumb?: boolean }> = React.memo(({ theme, palette, thumb }) =>
  theme.decor ? (
    <svg viewBox="0 0 1280 720" width="100%" height="100%" preserveAspectRatio={thumb ? "xMaxYMid slice" : "none"} style={{ position: "absolute", inset: 0 }} aria-hidden>
      {art(theme.decor, palette)}
    </svg>
  ) : null
);
ThemeDecor.displayName = "ThemeDecor";
