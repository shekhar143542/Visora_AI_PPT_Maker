import React from "react";
import css from "./landing.module.css";

const LINES = [1, -1].flatMap((side) => Array.from({ length: 36 }, (_, i) => {
  const x = i * 5 * side, y = i * 6;
  return {
    d: `M${x - 380} ${-189 - y}C${x - 380} ${-189 - y} ${x - 312} ${216 - y} ${152 - x} ${343 - y}C${616 - x} ${470 - y} ${684 - x} ${875 - y} ${684 - x} ${875 - y}`,
    width: 0.25 + i * 0.012, strength: 0.1 + i * 0.011,
    // Fixed, uneven timings: the lines drift apart and the server and browser agree on them.
    seconds: 22 + ((i * 7) % 12), start: -((i * 13 + (side > 0 ? 0 : 9)) % 31),
  };
}));

/** Lines that flow slowly behind the opening and the ending. */
export const Waves: React.FC = () => (
  <div aria-hidden className={css.waves}>
    <svg viewBox="0 0 696 316" preserveAspectRatio="xMidYMid slice" fill="none">
      {LINES.map((l, i) => <path key={i} d={l.d} pathLength={1} stroke="currentColor" strokeWidth={l.width} strokeOpacity={l.strength} style={{ animationDuration: `${l.seconds}s`, animationDelay: `${l.start}s` }} />)}
    </svg>
  </div>
);
