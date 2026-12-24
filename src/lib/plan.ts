/** What the free plan includes. Change the numbers here: the server checks and the screens both read them. */
export const FREE = {
  /** Presentations a user can ever create, whichever way: AI, template, outline, import or copy. Deleting does not give one back. */
  created: 2,
  /** Times the AI may draft an outline. */
  outlines: 10,
  /** Times the AI may write a whole presentation. Leaves room to try again after a failure. */
  generations: 6,
  /** Uses of "Ask AI" in the editor. */
  aiEdits: 10,
  /** Slides in one AI presentation. */
  slides: 10,
  /** AI pictures in one presentation. */
  pictures: 3,
  templates: ["project-proposal", "marketing-plan", "lesson-plan", "resume"],
};
export const PREMIUM_SLIDES = 20;
/** AI pictures in one Premium presentation. */
export const PREMIUM_PICTURES = 6;

/** The things that are counted. */
export type Counted = "created" | "outlines" | "generations" | "aiEdits";
export type Plan = { premium: boolean; used: Record<Counted, number> };

export const NOTHING_USED: Record<Counted, number> = { created: 0, outlines: 0, generations: 0, aiEdits: 0 };
export const left = (plan: Plan, what: Counted) => (plan.premium ? Infinity : Math.max(0, FREE[what] - plan.used[what]));
export const isFreeTemplate = (id: string) => FREE.templates.includes(id);

export const LIMIT_MESSAGE: Record<Counted, string> = {
  created: `You have used your ${FREE.created} free presentations. Upgrade to Premium to create more.`,
  outlines: `You have used your ${FREE.outlines} free AI outlines. You can still write your own outline, or upgrade to Premium.`,
  generations: "You have used all free AI generations. Upgrade to Premium to generate more.",
  aiEdits: `You have used your ${FREE.aiEdits} free AI edits. Upgrade to Premium for more.`,
};

/** The planned price. Nothing can be bought yet: these numbers are only shown. */
export const PRICE = { sign: "₹", month: 499, year: 4788, onSale: false };
export const money = (n: number) => `${PRICE.sign}${n.toLocaleString("en-IN")}`;
