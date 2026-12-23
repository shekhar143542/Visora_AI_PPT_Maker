import React from "react";
import type { ChartElement } from "@/lib/deck/types";
import { contrast, resolveColor, type Palette } from "@/lib/deck/palette";

const nice = (max: number) => {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return ([1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((m) => m * p >= max * 0.9999) ?? 10) * p;
};
const short = (n: number) => {
  const a = Math.abs(n);
  return a >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : a >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : a >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : `${+n.toFixed(2)}`;
};
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + "…" : s);

/** Smooth curve that never overshoots the data between two points. */
const curve = (pts: (readonly [number, number])[]) =>
  pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const m = (px + x) / 2;
    return `C${m},${py} ${m},${y} ${x},${y}`;
  }).join(" ");
const straight = (pts: (readonly [number, number])[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");

export const chartColors = (el: Pick<ChartElement, "colors">, palette: Palette, count: number): string[] =>
  Array.from({ length: count }, (_, i) => (el.colors?.[i] ? resolveColor(el.colors[i], palette) : palette.chart[i % palette.chart.length]));

export const ChartView: React.FC<{ el: ChartElement; palette: Palette }> = ({ el, palette }) => {
  const { w, labels, chart } = el;
  const series = el.series.length ? el.series : [{ name: "", values: [] }];
  const round = chart === "pie" || chart === "doughnut";
  const fs = Math.max(11, Math.min(17, w / 42));
  const text = { fill: palette.muted, fontSize: fs };
  const names = round ? labels : series.map((s) => s.name);
  const colors = chartColors(el, palette, names.length);
  const legend = !el.hideLegend && (round || series.length > 1);
  const fmt = (n: number) => `${n < 0 ? "-" : ""}${el.prefix ?? ""}${short(Math.abs(n))}${el.suffix ?? ""}`;
  const th = el.title ? fs * 2.3 : 0;
  const h = el.h - th;

  const body = () => {
    if (round) {
      const vals = labels.map((_, i) => Math.max(0, series[0].values[i] ?? 0));
      const total = vals.reduce((a, b) => a + b, 0) || 1;
      const r = Math.max(10, Math.min(h / 2 - 8, legend ? w * 0.28 : w / 2 - 8));
      const cx = legend ? r + 14 : w / 2;
      const cy = h / 2;
      let a = -Math.PI / 2;
      const gap = Math.min(fs * 2, (h - 10) / names.length);
      return (
        <>
          {vals.map((v, i) => {
            const frac = v / total;
            if (!frac) return null;
            const mid = a + frac * Math.PI;
            const b = a + frac * Math.PI * 2;
            const d = `M${cx},${cy} L${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} A${r},${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${cx + r * Math.cos(b)},${cy + r * Math.sin(b)} Z`;
            a = b;
            const lr = r * (chart === "doughnut" ? 0.8 : 0.66);
            return (
              <g key={i}>
                {frac > 0.9999 ? <circle cx={cx} cy={cy} r={r} fill={colors[i]} /> : <path d={d} fill={colors[i]} stroke={palette.bg} strokeWidth={2.5} />}
                {!el.hideValues && frac > 0.055 && (
                  <text x={cx + lr * Math.cos(mid)} y={cy + lr * Math.sin(mid) + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={700}
                    fill={contrast("#ffffff", colors[i]) >= 2.6 ? "#ffffff" : "#111827"}>{Math.round(frac * 100)}%</text>
                )}
              </g>
            );
          })}
          {chart === "doughnut" && <circle cx={cx} cy={cy} r={r * 0.6} fill={palette.bg} />}
          {legend && names.map((n, i) => {
            const y = cy - ((names.length - 1) * gap) / 2 + i * gap;
            const x = cx + r + 36;
            return (
              <g key={i}>
                <rect x={x} y={y - fs * 0.5} width={fs * 0.9} height={fs * 0.9} rx={4} fill={colors[i]} />
                <text x={x + fs * 1.6} y={y + fs * 0.32} fontSize={Math.min(fs, gap * 0.85)} fill={palette.text}>
                  {clip(n, Math.max(4, Math.floor((w - x) / (fs * 0.6)) - 9))}
                  {!el.hideValues && <tspan fill={palette.muted}>{`  ${fmt(vals[i])}`}</tspan>}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    const lh = legend ? fs * 2.4 : 0;
    const legendRow = legend && (() => {
      const widths = names.map((n) => clip(n, 24).length * fs * 0.56 + fs * 2.6);
      let x = Math.max(0, (w - widths.reduce((a, b) => a + b, 0)) / 2);
      return names.map((name, i) => {
        const at = x;
        x += widths[i];
        return (
          <g key={i}>
            <rect x={at} y={4} width={fs * 0.9} height={fs * 0.9} rx={4} fill={colors[i]} />
            <text x={at + fs * 1.35} y={4 + fs * 0.82} {...text}>{clip(name, 24)}</text>
          </g>
        );
      });
    })();
    const stacked = !!el.stacked && ["column", "bar", "area"].includes(chart);

    if (chart === "radar") {
      const n = Math.max(3, labels.length);
      const max = nice(Math.max(0, ...series.flatMap((s) => s.values)));
      const r = Math.max(10, Math.min((h - lh) / 2 - fs * 2, w / 2 - fs * 6));
      const cx = w / 2;
      const cy = lh + (h - lh) / 2;
      const at = (i: number, v: number) => {
        const a = (Math.PI * 2 * i) / n - Math.PI / 2;
        return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v] as const;
      };
      return (
        <>
          {legendRow}
          {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={Array.from({ length: n }, (_, i) => at(i, k).join(",")).join(" ")} fill="none" stroke={palette.border} strokeWidth={1.2} />)}
          {labels.map((l, i) => {
            const [x, y] = at(i, 1);
            const [tx, ty] = at(i, 1 + (fs * 1.1) / r);
            return (
              <g key={i}>
                <line x1={cx} y1={cy} x2={x} y2={y} stroke={palette.border} strokeWidth={1.2} />
                <text x={tx} y={ty + fs * 0.35} textAnchor={Math.abs(tx - cx) < 8 ? "middle" : tx > cx ? "start" : "end"} {...text}>{clip(l, 16)}</text>
              </g>
            );
          })}
          {series.map((s, si) => {
            const pts = labels.map((_, i) => at(i, Math.max(0, s.values[i] ?? 0) / max));
            return <polygon key={si} points={pts.map((p) => p.join(",")).join(" ")} fill={colors[si]} fillOpacity={0.2} stroke={colors[si]} strokeWidth={3} strokeLinejoin="round" />;
          })}
        </>
      );
    }

    const sums = labels.map((_, i) => series.reduce((a, s) => ({ p: a.p + Math.max(0, s.values[i] ?? 0), n: a.n + Math.min(0, s.values[i] ?? 0) }), { p: 0, n: 0 }));
    const highest = stacked ? Math.max(0, ...sums.map((x) => x.p)) : Math.max(0, ...series.flatMap((s) => s.values));
    const lowest = stacked ? Math.min(0, ...sums.map((x) => x.n)) : Math.min(0, ...series.flatMap((s) => s.values));
    const max = highest > 0 ? nice(highest) : 0;
    const min = lowest < 0 ? -nice(-lowest) : 0;
    const span = max - min || 1;
    const ticks = Array.from({ length: 5 }, (_, i) => min + (span * i) / 4);
    const horizontal = chart === "bar";
    const tickW = Math.max(...ticks.map((t) => fmt(t).length)) * fs * 0.6 + 14;
    const left = horizontal ? Math.min(w * 0.34, Math.max(...labels.map((l) => l.length), 3) * fs * 0.58 + 16) : el.hideGrid ? 8 : tickW;
    const top = 10 + lh + (!el.hideValues && !horizontal ? fs * 0.6 : 0);
    const pw = w - left - (horizontal && !el.hideValues ? fs * 3.4 : 16);
    const ph = h - top - (horizontal && el.hideGrid ? 6 : fs * 2.2);
    const n = Math.max(1, labels.length);
    const pos = (v: number) => (horizontal ? left + ((v - min) / span) * pw : top + ph - ((v - min) / span) * ph);
    const band = (horizontal ? ph : pw) / n;
    const per = stacked ? 1 : series.length;
    const bar = Math.min(84, (band * 0.7) / per);
    // Skip labels that would run into each other.
    const longest = Math.max(1, ...labels.map((l) => Math.min(l.length, 14)));
    const every = horizontal ? Math.max(1, Math.ceil((fs * 1.15) / band)) : Math.max(1, Math.ceil(Math.min(longest * fs * 0.56 + 8, fs * 4.4) / band));
    const roomy = !el.hideValues && (horizontal ? bar >= fs * 0.95 : bar >= fs * 1.5) && n * per <= 24;
    const base = pos(Math.max(min, Math.min(0, max)));

    return (
      <>
        {legendRow}
        {!el.hideGrid && ticks.map((t, i) => horizontal ? (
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
        {labels.map((l, i) => i % every ? null : horizontal ? (
          <text key={i} x={left - 12} y={top + band * (i + 0.5) + fs * 0.35} textAnchor="end" {...text}>{clip(l, Math.floor((left - 12) / (fs * 0.55)))}</text>
        ) : (
          <text key={i} x={left + band * (i + 0.5)} y={h - fs * 0.55} textAnchor="middle" {...text}>{clip(l, Math.max(3, Math.floor((band * every) / (fs * 0.56))))}</text>
        ))}
        {(chart === "column" || chart === "bar") && labels.map((_, i) => {
          let up = 0;
          let down = 0;
          return series.map((s, si) => {
            const v = s.values[i] ?? 0;
            const from = stacked ? (v >= 0 ? up : down) : 0;
            if (v >= 0) up += v; else down += v;
            const a = pos(from);
            const b = pos(from + v);
            const len = Math.max(v ? 1 : 0, Math.abs(a - b));
            const start = band * (i + 0.5) - (bar * per) / 2 + (stacked ? 0 : si * bar);
            const pad = Math.min(1.5, bar * 0.08);
            const rx = stacked ? 0 : Math.min(6, bar / 4);
            const inside = stacked ? { fill: contrast("#ffffff", colors[si]) >= 2.6 ? "#ffffff" : "#111827" } : { fill: palette.text };
            return (
              <g key={si}>
                {horizontal
                  ? <rect x={Math.min(a, b)} y={top + start + pad} width={len} height={Math.max(1, bar - pad * 2)} rx={rx} fill={colors[si]} />
                  : <rect x={left + start + pad} y={Math.min(a, b)} width={Math.max(1, bar - pad * 2)} height={len} rx={rx} fill={colors[si]} />}
                {roomy && v !== 0 && (!stacked || len > fs * 1.3) && (horizontal
                  ? <text x={stacked ? (a + b) / 2 : v < 0 ? b - 6 : b + 6} y={top + start + bar / 2 + fs * 0.33} textAnchor={stacked ? "middle" : v < 0 ? "end" : "start"} fontSize={fs * 0.92} fontWeight={600} {...inside}>{fmt(v)}</text>
                  : <text x={left + start + bar / 2} y={stacked ? (a + b) / 2 + fs * 0.33 : v < 0 ? b + fs * 1.1 : b - 6} textAnchor="middle" fontSize={fs * 0.92} fontWeight={600} {...inside}>{fmt(v)}</text>)}
              </g>
            );
          });
        })}
        {(chart === "line" || chart === "area") && (() => {
          const run = labels.map(() => 0);
          const path = el.smooth ? curve : straight;
          return series.map((s, si) => {
            const lower = labels.map((_, i) => [left + band * (i + 0.5), stacked ? pos(run[i]) : base] as const);
            const pts = labels.map((_, i) => {
              const v = s.values[i] ?? 0;
              if (stacked) run[i] += v;
              return [left + band * (i + 0.5), pos(stacked ? run[i] : v)] as const;
            });
            if (!pts.length) return null;
            const back = [...lower].reverse();
            return (
              <g key={si}>
                {chart === "area" && <path d={`${path(pts)} ${path(back).replace(/^M/, "L")} Z`} fill={colors[si]} opacity={stacked ? 0.55 : 0.22} />}
                <path d={path(pts)} fill="none" stroke={colors[si]} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
                {n <= 24 && pts.map(([x, y], i) => (
                  <g key={i}>
                    <circle cx={x} cy={y} r={5} fill={palette.bg} stroke={colors[si]} strokeWidth={3} />
                    {!el.hideValues && series.length === 1 && n <= 14 && <text x={x} y={y - 12} textAnchor="middle" fontSize={fs * 0.92} fontWeight={600} fill={palette.text}>{fmt(s.values[i] ?? 0)}</text>}
                  </g>
                ))}
              </g>
            );
          });
        })()}
        {min < 0 && (horizontal ? <line x1={base} x2={base} y1={top} y2={top + ph} stroke={palette.muted} /> : <line x1={left} x2={left + pw} y1={base} y2={base} stroke={palette.muted} />)}
      </>
    );
  };

  return (
    <svg width={w} height={el.h} role="img" aria-label={el.title || "Chart"} style={{ display: "block", overflow: "visible" }}>
      {el.title && <text x={w / 2} y={fs * 1.35} textAnchor="middle" fontSize={fs * 1.25} fontWeight={palette.heading.weight} fontFamily={palette.heading.font} fill={palette.text}>{clip(el.title, Math.floor(w / (fs * 0.72)))}</text>}
      <g transform={`translate(0 ${th})`}>{body()}</g>
    </svg>
  );
};
