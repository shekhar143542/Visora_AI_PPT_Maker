import "server-only";
import { client } from "@/lib/prisma";
import { FREE, NOTHING_USED, type Counted, type Plan } from "@/lib/plan";

type Account = { id: string; subscription: boolean | null };

/** Presentations made before counting began, including those in the trash. */
const existing = (userId: string) => client.project.count({ where: { userId } });

export const planOf = async (user: Account): Promise<Plan> => {
  if (user.subscription) return { premium: true, used: NOTHING_USED };
  const row = await client.usage.findUnique({ where: { userId: user.id } });
  if (!row) return { premium: false, used: { ...NOTHING_USED, created: await existing(user.id) } };
  return { premium: false, used: { created: row.created, outlines: row.outlines, generations: row.generations, aiEdits: row.aiEdits } };
};

/**
 * Take one from the user's allowance, before doing the work. Returns false when nothing is left.
 * The database checks and counts in one step, so two requests at once cannot both take the last one.
 */
export const take = async (user: Account, what: Counted): Promise<boolean> => {
  if (user.subscription) return true;
  if (!(await client.usage.findUnique({ where: { userId: user.id }, select: { userId: true } })))
    await client.usage.createMany({ data: [{ userId: user.id, created: await existing(user.id) }], skipDuplicates: true });
  const { count } = await client.usage.updateMany({ where: { userId: user.id, [what]: { lt: FREE[what] } }, data: { [what]: { increment: 1 } } });
  return count === 1;
};

/** The work failed, so it should not count. */
export const giveBack = async (user: Account, what: Counted) => {
  if (user.subscription) return;
  await client.usage.updateMany({ where: { userId: user.id, [what]: { gt: 0 } }, data: { [what]: { decrement: 1 } } }).catch((e) => console.error("Could not give back usage", e));
};
