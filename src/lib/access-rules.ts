/**
 * Who may do what. Visora and the admin website contain the same copy of this file, so the admin always sees
 * exactly what Visora will do.
 */
export const FEATURES = [
  { id: "critic", name: "AI Critic", text: "Review a deck and rebuild weak slides" },
  { id: "rehearsal", name: "Rehearsal Coach", text: "Practise out loud and get a report" },
  { id: "video", name: "Video Maker", text: "Turn slides into a narrated video" },
  { id: "templates", name: "All templates", text: "Every template, not only the free ones" },
  { id: "personalise", name: "Personalise templates", text: "Rewrite a template for a topic with AI" },
  { id: "images", name: "Single AI pictures", text: "Create a picture in the editor" },
] as const;
export type Feature = (typeof FEATURES)[number]["id"];
/** Free users may use these once. */
export const TRY_FEATURES = ["rehearsal", "video"] as const;
export type TryFeature = (typeof TRY_FEATURES)[number];

export const LIMITS = [
  { id: "created", name: "Presentations", counted: true, max: 100_000 },
  { id: "outlines", name: "AI outlines", counted: true, max: 100_000 },
  { id: "generations", name: "AI presentations", counted: true, max: 100_000 },
  { id: "aiEdits", name: "AI edits", counted: true, max: 100_000 },
  { id: "slides", name: "Slides in an AI presentation", counted: false, max: 30 },
  { id: "pictures", name: "AI pictures in a presentation", counted: false, max: 6 },
] as const;
export type Limit = (typeof LIMITS)[number]["id"];
/** null: no limit. */
export type Limits = Record<Limit, number | null>;

export const FREE_LIMITS: Limits = { created: 2, outlines: 3, generations: 1, aiEdits: 3, slides: 10, pictures: 3 };
export const PREMIUM_LIMITS: Limits = { created: null, outlines: null, generations: null, aiEdits: null, slides: 20, pictures: 6 };

/** For everybody. Missing: as the plan says. */
export type Global = Partial<Record<Feature, "off" | "everyone">>;
/** For one user. Missing: as the plan says. */
export interface Rule { premiumUntil: Date | null; paused: boolean; features: Partial<Record<Feature, boolean>>; limits: Partial<Record<Limit, number>> }
export interface Rights { premium: boolean; paused: boolean; features: Record<Feature, boolean>; limits: Limits; /** Not open, but one free try is allowed. A feature the admin blocked or switched off has none. */ tries: Record<TryFeature, boolean> }

const object = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v)) : {});
/** Whatever is in the database, only known names and sensible values are used. */
export const cleanFeatures = (v: unknown): Rule["features"] => { const o = object(v); return Object.fromEntries(FEATURES.filter((f) => typeof o[f.id] === "boolean").map((f) => [f.id, o[f.id]])); };
export const cleanLimits = (v: unknown): Rule["limits"] => { const o = object(v); return Object.fromEntries(LIMITS.filter((l) => Number.isInteger(o[l.id]) && (o[l.id] as number) >= 0).map((l) => [l.id, Math.min(l.max, o[l.id] as number)])); };
export const cleanGlobal = (v: unknown): Global => { const o = object(v); return Object.fromEntries(FEATURES.filter((f) => o[f.id] === "off" || o[f.id] === "everyone").map((f) => [f.id, o[f.id]])) as Global; };

export const isPremium = (subscription: boolean | null | undefined, until: Date | null | undefined, now = new Date()) => !!subscription && (!until || until > now);

/** Paused beats everything. Then: switched off for everybody, the user's own rule, open for everybody, the plan. */
export const rightsOf = (subscription: boolean | null | undefined, rule: Rule | null, all: Global, now = new Date()): Rights => {
  const paused = !!rule?.paused, premium = isPremium(subscription, rule?.premiumUntil, now);
  const features = Object.fromEntries(FEATURES.map(({ id }) => [id, !paused && all[id] !== "off" && (rule?.features[id] ?? (all[id] === "everyone" || premium))])) as Rights["features"];
  const tries = Object.fromEntries(TRY_FEATURES.map((id) => [id, !paused && !features[id] && all[id] !== "off" && rule?.features[id] === undefined])) as Rights["tries"];
  return { premium, paused, features, tries, limits: { ...(premium ? PREMIUM_LIMITS : FREE_LIMITS), ...rule?.limits } };
};
