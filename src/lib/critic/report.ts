import { CHECKS, MAX_SLIDES, type CheckId, type Finding } from "./types";

/** A finished review, as it is shared. It holds pictures of the slides, never the slides or the speaker notes. */
export interface ReportSlide {
  label: string;
  name: string;
  picture: string;
  /** What was wrong with the original. */
  findings: Finding[];
  /** Only after Fix All, for slides whose new version is used. */
  after?: { pictures: string[]; did: string[]; open: Finding[] };
}
export interface Report {
  title: string;
  score: number;
  before?: number;
  improved: number;
  /** About the presentation as a whole. */
  whole: Finding[];
  slides: ReportSlide[];
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const list = (v: unknown, max: number) => (Array.isArray(v) ? (v as Record<string, unknown>[]).slice(0, max) : []);
const score = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v)) || 0));
const num = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
/** Only pictures from our own storage, so a shared page can never load something from elsewhere. */
const picture = (v: unknown) => (typeof v === "string" && /^https:\/\/ucarecdn\.com\/[0-9a-f-]{36}\/$/.test(v) ? v : "");

const findings = (v: unknown): Finding[] => list(v, 40).flatMap((f, i): Finding[] => {
  const check = CHECKS.find((c) => c.id === f?.check)?.id as CheckId | undefined;
  if (!check || !text(f.problem, 1)) return [];
  const spots = list(f.spots, 12).map((s) => ({ x: num(s?.x), y: num(s?.y), w: num(s?.w), h: num(s?.h) }));
  const corrections = list(f.corrections, 20).map((c) => ({ wrong: text(c?.wrong, 200), right: text(c?.right, 200) })).filter((c) => c.wrong && c.right);
  return [{
    id: `f${i}`, check, level: f.level === "major" ? "major" : "minor", problem: text(f.problem, 400), why: text(f.why, 400), advice: text(f.advice, 400), fix: f.fix === "you" ? "you" : "auto",
    ...(spots.length && { spots }), ...(corrections.length && { corrections }),
  }];
});

/** Never trust what a browser sends: rebuild the report from known fields only. */
export const cleanReport = (v: unknown): Report | null => {
  const r = v as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return null;
  const slides = list(r.slides, MAX_SLIDES).map((s): ReportSlide => {
    const a = s?.after as Record<string, unknown> | undefined;
    return {
      label: text(s?.label, 60), name: text(s?.name, 200), picture: picture(s?.picture), findings: findings(s?.findings),
      ...(a && { after: { pictures: (Array.isArray(a.pictures) ? a.pictures : []).slice(0, 6).map(picture).filter(Boolean), did: (Array.isArray(a.did) ? a.did : []).slice(0, 10).map((d) => text(d, 800)).filter(Boolean), open: findings(a.open) } }),
    };
  });
  if (!slides.length) return null;
  return { title: text(r.title, 200).trim() || "Presentation", score: score(r.score), ...(r.before !== undefined && { before: score(r.before) }), improved: Math.min(slides.length, num(r.improved)), whole: findings(r.whole), slides };
};
