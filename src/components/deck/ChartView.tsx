import React from "react";
import type { ChartElement } from "@/lib/deck/types";
import type { Palette } from "@/lib/deck/palette";

const nice = (max: number) => {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= max) ?? 10) * p;
};
const fmt = (n: number) =>
  Math.abs(n) >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : Math.abs(n) >= 1e6 ? `${+(n / 1e6).toFixed(1)}M`
    : Math.abs(n) >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : `${+n.toFixed(2)}`;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : s);

export const ChartView: React.FC<{ el: ChartElement; palette: Palette }> = ({ el, palette }) => {
  const { w, h, labels, chart } = el;
  const series = el.series.length ? el.series : [{ name: "", values: [] }];
  const round = chart === "pie" || chart === "doughnut";
  const legend = round || series.length > 1;
  const fs = Math.max(12, Math.min(17, w / 42));
  const text = { fill: palette.muted, fontSize: fs };
  const color = (i: number) => palette.chart[i % palette.chart.length];
  const names = round ? labels : series.map((s) => s.name);
  const lh = legend && !round ? fs * 2.4 : 0;

  if (round) {
    const vals = labels.map((_, i) => Math.max(0, series[0].values[i] ?? 0));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const r = Math.min(h / 2 - 10, w * 0.28);
    const cx = r + 14;
    const cy = h / 2;
    let a = -Math.PI / 2;
    return (
      <svg width={w} height={h} role="img" aria-label="Chart">
        {vals.map((v, i) => {
          const frac = v / total;
          if (!frac) return null;
          if (frac > 0.9999) return <circle key={i} cx={cx} cy={cy} r={r} fill={color(i)} />;
          const b = a + frac * Math.PI * 2;
          const d = `M${cx},${cy} L${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} A${r},${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${cx + r * Math.cos(b)},${cy + r * Math.sin(b)} Z`;
          a = b;
          return <path key={i} d={d} fill={color(i)} stroke={palette.bg} strokeWidth={2.5} />;
        })}
        {chart === "doughnut" && <circle cx={cx} cy={cy} r={r * 0.6} fill={palette.bg} />}
        {names.map((n, i) => {
          const y = cy - ((names.length - 1) * fs * 2) / 2 + i * fs * 2;
          const x = cx + r + 40;
          return (
            <g key={i}>
              <rect x={x} y={y - fs * 0.55} width={fs * 0.9} height={fs * 0.9} rx={4} fill={color(i)} />
              <text x={x + fs * 1.6} y={y + fs * 0.3} {...text} fill={palette.text}>
                {clip(n, Math.floor((w - x) / (fs * 0.6)) - 7)}
                <tspan fill={palette.muted}>{`  ${Math.round((vals[i] / total) * 100)}%`}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  const all = series.flatMap((s) => s.values);
  const max = nice(Math.max(0, ...all));
  const lowest = Math.min(0, ...all);
  const min = lowest < 0 ? -nice(-lowest) : 0;
  const ticks = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4);
  const horizontal = chart === "bar";
  const left = horizontal ? Math.min(w * 0.3, Math.max(...labels.map((l) => l.length), 3) * fs * 0.58 + 16) : fs * 3.4;
  const top = 12 + lh;
  const pw = w - left - 20;
  const ph = h - top - fs * 2.4;
  const n = Math.max(1, labels.length);
  const pos = (v: number) => (horizontal ? left + ((v - min) / (max - min)) * pw : top + ph - ((v - min) / (max - min)) * ph);
  const band = (horizontal ? ph : pw) / n;
  const bar = Math.min(72, (band * 0.68) / series.length);

  return (
    <svg width={w} height={h} role="img" aria-label="Chart">
      {legend && (() => {
        let x = left;
        return names.map((name, i) => {
          const at = x;
          x += name.length * fs * 0.58 + fs * 3;
          return (
            <g key={i}>
              <rect x={at} y={4} width={fs * 0.9} height={fs * 0.9} rx={4} fill={color(i)} />
              <text x={at + fs * 1.4} y={4 + fs * 0.82} {...text}>{name}</text>
            </g>
          );
        });
      })()}
      {ticks.map((t, i) => horizontal ? (
        <g key={i}>
          <line x1={pos(t)} x2={pos(t)} y1={top} y2={top + ph} stroke={palette.border} strokeWidth={1} />
          <text x={pos(t)} y={h - fs * 0.6} textAnchor="middle" {...text}>{fmt(t)}</text>
        </g>
      ) : (
        <g key={i}>
          <line x1={left} x2={left + pw} y1={pos(t)} y2={pos(t)} stroke={palette.border} strokeWidth={1} />
          <text x={left - 10} y={pos(t) + fs * 0.35} textAnchor="end" {...text}>{fmt(t)}</text>
        </g>
      ))}
      {labels.map((l, i) => horizontal ? (
        <text key={i} x={left - 12} y={top + band * (i + 0.5) + fs * 0.35} textAnchor="end" {...text}>{clip(l, Math.floor((left - 12) / (fs * 0.55)))}</text>
      ) : (
        <text key={i} x={left + band * (i + 0.5)} y={h - fs * 0.6} textAnchor="middle" {...text}>{clip(l, Math.max(3, Math.floor(band / (fs * 0.56))))}</text>
      ))}
      {(chart === "column" || chart === "bar") && series.map((s, si) => labels.map((_, i) => {
        const v = s.values[i] ?? 0;
        const start = band * (i + 0.5) - (bar * series.length) / 2 + si * bar;
        const a = pos(Math.min(0, v));
        const b = pos(Math.max(0, v));
        const len = Math.max(1, Math.abs(a - b));
        const single = series.length === 1;
        return (
          <g key={`${si}-${i}`}>
            {horizontal
              ? <rect x={a} y={top + start + 1.5} width={len} height={bar - 3} rx={5} fill={color(si)} />
              : <rect x={left + start + 1.5} y={b} width={bar - 3} height={len} rx={6} fill={color(si)} />}
            {single && !horizontal && <text x={left + start + bar / 2} y={b - 7 < top + 6 ? b + fs * 1.3 : b - 7} textAnchor="middle" fontSize={fs} fontWeight={600} fill={b - 7 < top + 6 ? palette.onAccent : palette.text}>{fmt(v)}</text>}
          </g>
        );
      }))}
      {(chart === "line" || chart === "area") && series.map((s, si) => {
        const pts = labels.map((_, i) => [left + band * (i + 0.5), pos(s.values[i] ?? 0)] as const);
        if (!pts.length) return null;
        const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
        return (
          <g key={si}>
            {chart === "area" && <path d={`${d} L${pts[pts.length - 1][0]},${pos(0)} L${pts[0][0]},${pos(0)} Z`} fill={color(si)} opacity={0.22} />}
            <path d={d} fill="none" stroke={color(si)} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={5.5} fill={palette.bg} stroke={color(si)} strokeWidth={3} />)}
          </g>
        );
      })}
    </svg>
  );
};
