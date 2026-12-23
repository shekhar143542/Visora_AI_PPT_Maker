import type { Slide } from "@/lib/types";

/** Every slide is a fixed 1280 x 720 canvas (16:9). All geometry is in these units. */
export const SLIDE_W = 1280;
export const SLIDE_H = 720;

/**
 * Colours are either a theme token, which follows the deck theme, or a CSS hex colour.
 */
export type ThemeToken =
  | "text" | "muted" | "accent" | "onAccent" | "bg" | "surface" | "border" | "accentSoft";
export type DeckColor = ThemeToken | (string & {});

export interface Run {
  t: string;
  b?: boolean;
  i?: boolean;
  u?: boolean;
  s?: boolean;
  c?: DeckColor;
}
export type Paragraph = Run[];

export type EntryAnimation = "none" | "fade" | "rise" | "slide" | "zoom";
export type SlideTransition = "none" | "fade" | "slide" | "zoom" | "flip";

interface ElementBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation?: number;
  opacity?: number;
  locked?: boolean;
  shadow?: boolean;
  animation?: EntryAnimation;
  /** Elements with the same group id are selected and moved together. */
  group?: string;
  /** What the element says in its layout ("title", "item.0.text"...). Lets a slide switch layouts. */
  role?: string;
  /** Web address, or "slide:<id>" for another slide. */
  link?: string;
}

export interface TextStyle {
  paras: Paragraph[];
  size: number;
  /** A CSS font family, or "heading" for the theme's heading font. */
  font?: string;
  color: DeckColor;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  lineHeight?: number;
  list?: "none" | "bullet" | "number";
  /** Shown in the editor only, while the text is empty. */
  placeholder?: string;
}

export interface TextElement extends ElementBase, TextStyle {
  type: "text";
}

export type ShapeKind =
  | "rect" | "round" | "ellipse" | "triangle" | "diamond" | "hexagon"
  | "arrow" | "chevron" | "star" | "line";

export interface ShapeElement extends ElementBase, TextStyle {
  type: "shape";
  shape: ShapeKind;
  fill: DeckColor | "none";
  stroke?: DeckColor;
  strokeWidth?: number;
  /** Corner radius, for "round". */
  radius?: number;
  /** Arrow heads, for "line". */
  arrow?: "end" | "both";
}

export type ImageFilter = "none" | "grayscale" | "warm" | "cool" | "vivid" | "fade" | "dark";

export interface ImageElement extends ElementBase {
  type: "image";
  src: string;
  alt: string;
  fit?: "cover" | "contain";
  radius?: number;
  /** Crop: magnification from 1, and the point to keep in view (0..1). */
  zoom?: number;
  fx?: number;
  fy?: number;
  filter?: ImageFilter;
}

export interface TableElement extends ElementBase {
  type: "table";
  cells: string[][];
  header: boolean;
  size: number;
}

export type ChartKind = "column" | "bar" | "line" | "area" | "pie" | "doughnut" | "radar";
export interface ChartElement extends ElementBase {
  type: "chart";
  chart: ChartKind;
  labels: string[];
  series: { name: string; values: number[] }[];
  title?: string;
  stacked?: boolean;
  smooth?: boolean;
  hideValues?: boolean;
  hideLegend?: boolean;
  hideGrid?: boolean;
  prefix?: string;
  suffix?: string;
  colors?: DeckColor[];
  /** The numbers are not the user's own yet: placeholder values, or written by the AI. */
  origin?: "sample" | "ai";
}

export interface VideoElement extends ElementBase {
  type: "video";
  url: string;
  radius?: number;
}

export interface IconElement extends ElementBase {
  type: "icon";
  icon: string;
  color: DeckColor;
}

export type DeckElement =
  | TextElement | ShapeElement | ImageElement | TableElement | ChartElement | IconElement | VideoElement;

export interface SlideBackground {
  color?: DeckColor;
  image?: string;
  /** 0..1 dark overlay on top of the image, to keep text readable. */
  dim?: number;
}

export interface DeckSlide extends Slide {
  elements: DeckElement[];
  background?: SlideBackground;
  notes?: string;
  transition?: SlideTransition;
  hidden?: boolean;
  footer?: { text?: string; number?: boolean };
}

export const hasText = (el: DeckElement): el is TextElement | ShapeElement =>
  el.type === "text" || el.type === "shape";
