import { FREE_LIMITS, PREMIUM_LIMITS, type Feature, type Limits, type TryFeature } from "./access-rules";

/** What the free plan includes. The numbers are in access-rules.ts, which the admin website shares. */
export const FREE = {
  /** Presentations a user can ever create, whichever way: AI, template, outline, import or copy. Deleting does not give one back. */
  created: FREE_LIMITS.created!,
  /** Times the AI may draft an outline. */
  outlines: FREE_LIMITS.outlines!,
  /** Times the AI may write a whole presentation. A try that fails before the first slide does not count. */
  generations: FREE_LIMITS.generations!,
  /** Uses of "Ask AI" in the editor. */
  aiEdits: FREE_LIMITS.aiEdits!,
  /** Slides in one AI presentation. */
  slides: FREE_LIMITS.slides!,
  /** AI pictures in one presentation. */
  pictures: FREE_LIMITS.pictures!,
  templates: ["project-proposal", "marketing-plan", "lesson-plan", "resume"],
};
export const PREMIUM_SLIDES = PREMIUM_LIMITS.slides!;
/** AI pictures in one Premium presentation. */
export const PREMIUM_PICTURES = PREMIUM_LIMITS.pictures!;

/** The things that are counted. */
export type Counted = "created" | "outlines" | "generations" | "aiEdits";
/** What this user may do. Usually what the plan says, unless the admin decided otherwise. */
export type Plan = { premium: boolean; used: Record<Counted, number>; features: Record<Feature, boolean>; limits: Limits; /** One free try is still left. */ tries: Record<TryFeature, boolean> };

export const NOTHING_USED: Record<Counted, number> = { created: 0, outlines: 0, generations: 0, aiEdits: 0 };
export const left = (plan: Plan, what: Counted) => { const limit = plan.limits[what]; return limit === null ? Infinity : Math.max(0, limit - plan.used[what]); };
export const isFreeTemplate = (id: string) => FREE.templates.includes(id);

export const LIMIT_MESSAGE: Record<Counted, string> = {
  created: "You have made all the presentations your plan includes. Upgrade to Premium to create more.",
  outlines: "You have used all the AI outlines your plan includes. You can still write your own outline, or upgrade to Premium.",
  generations: "You have used all the AI presentations your plan includes. Upgrade to Premium to generate more.",
  aiEdits: "You have used all the AI edits your plan includes. Upgrade to Premium for more.",
};

/** The planned price. Nothing can be bought yet: these numbers are only shown. */
export const PRICE = { sign: "₹", month: 499, year: 4788, onSale: false };
export const money = (n: number) => `${PRICE.sign}${n.toLocaleString("en-IN")}`;
