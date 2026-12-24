import "server-only";
import { client } from "@/lib/prisma";
import { rightsFor, type Account } from "@/lib/access";
import { TRY_FEATURES, type Rights } from "@/lib/access-rules";
import { usedTries } from "@/lib/tries";
import { NOTHING_USED, type Counted, type Plan } from "@/lib/plan";

/** Presentations made before counting began, including those in the trash. */
const existing = (userId: string) => client.project.count({ where: { userId } });
const COUNTED: Counted[] = ["created", "outlines", "generations", "aiEdits"];

export const planOf = async (user: Account, rights?: Rights): Promise<Plan> => {
  const { premium, features, limits, tries: allowed } = rights ?? (await rightsFor(user));
  const gone = TRY_FEATURES.some((t) => allowed[t]) ? await usedTries(user.id).catch(() => [...TRY_FEATURES]) : [];
  const tries = Object.fromEntries(TRY_FEATURES.map((t) => [t, allowed[t] && !gone.includes(t)])) as Plan["tries"];
  // Without any limit there is nothing to count.
  if (COUNTED.every((c) => limits[c] === null)) return { premium, features, limits, tries, used: NOTHING_USED };
  const row = await client.usage.findUnique({ where: { userId: user.id } });
  const used = row ? { created: row.created, outlines: row.outlines, generations: row.generations, aiEdits: row.aiEdits } : { ...NOTHING_USED, created: await existing(user.id) };
  return { premium, features, limits, tries, used };
};

/**
 * Take one from the user's allowance, before doing the work. Returns false when nothing is left.
 * The database checks and counts in one step, so two requests at once cannot both take the last one.
 */
export const take = async (user: Account, what: Counted): Promise<boolean> => {
  const { paused, limits } = await rightsFor(user);
  if (paused) return false;
  const limit = limits[what];
  if (limit === null) return true;
  if (!(await client.usage.findUnique({ where: { userId: user.id }, select: { userId: true } })))
    await client.usage.createMany({ data: [{ userId: user.id, created: await existing(user.id) }], skipDuplicates: true });
  const { count } = await client.usage.updateMany({ where: { userId: user.id, [what]: { lt: limit } }, data: { [what]: { increment: 1 } } });
  return count === 1;
};

/** The work failed, so it should not count. */
export const giveBack = async (user: Account, what: Counted) => {
  try {
    if ((await rightsFor(user)).limits[what] === null) return;
    await client.usage.updateMany({ where: { userId: user.id, [what]: { gt: 0 } }, data: { [what]: { decrement: 1 } } });
  } catch (e) { console.error("Could not give back usage", e); }
};
