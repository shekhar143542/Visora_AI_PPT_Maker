import type { ShapeKind } from "@/lib/deck/types";

const poly = (pts: [number, number][], w: number, h: number) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${(x * w).toFixed(2)},${(y * h).toFixed(2)}`).join(" ") + " Z";

const star = Array.from({ length: 10 }, (_, i): [number, number] => {
  const r = i % 2 ? 0.21 : 0.5;
  const a = (Math.PI / 5) * i - Math.PI / 2;
  return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
});

export const shapePath = (shape: ShapeKind, w: number, h: number, radius = 16): string => {
  switch (shape) {
    case "ellipse":
      return `M0,${h / 2} A${w / 2},${h / 2} 0 1 1 ${w},${h / 2} A${w / 2},${h / 2} 0 1 1 0,${h / 2} Z`;
    case "round": {
      const r = Math.max(0, Math.min(radius, w / 2, h / 2));
      return `M${r},0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${h - r} A${r},${r} 0 0 1 ${w - r},${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z`;
    }
    case "triangle": return poly([[0.5, 0], [1, 1], [0, 1]], w, h);
    case "diamond": return poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]], w, h);
    case "hexagon": return poly([[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]], w, h);
    case "arrow": return poly([[0, 0.25], [0.62, 0.25], [0.62, 0], [1, 0.5], [0.62, 1], [0.62, 0.75], [0, 0.75]], w, h);
    case "chevron": return poly([[0, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0, 1], [0.25, 0.5]], w, h);
    case "star": return poly(star, w, h);
    default: return poly([[0, 0], [1, 0], [1, 1], [0, 1]], w, h);
  }
};
export const SHAPES: { shape: ShapeKind; label: string }[] = [
  { shape: "rect", label: "Rectangle" }, { shape: "round", label: "Rounded" }, { shape: "ellipse", label: "Ellipse" },
  { shape: "triangle", label: "Triangle" }, { shape: "diamond", label: "Diamond" }, { shape: "hexagon", label: "Hexagon" },
  { shape: "arrow", label: "Arrow" }, { shape: "chevron", label: "Chevron" }, { shape: "star", label: "Star" }, { shape: "line", label: "Line" },
];
