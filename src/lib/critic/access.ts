import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { client } from "@/lib/prisma";
import { PAUSED, rightsFor, SWITCHED_OFF } from "@/lib/access";
import type { Feature, TryFeature } from "@/lib/access-rules";
import { canTry } from "@/lib/tries";

export const CRITIC_LOCKED = "The AI Presentation Critic is part of Premium.";

type Access = { account: { id: string }; /** Only because of the free try. */ trial?: boolean; refused?: undefined; status?: undefined } | { account?: undefined; refused: string; status: 401 | 403 | 503 };

/** The signed-in account, if it may use one of these features. Every AI call of the Premium tools asks this first. */
export const criticAccount = async ({ anyPlan = false, locked = CRITIC_LOCKED, feature = ["critic"], tryOf, run }: { anyPlan?: boolean; locked?: string; feature?: Feature[]; tryOf?: TryFeature; run?: string } = {}): Promise<Access> => {
  try {
    const user = await currentUser();
    const account = user && (await client.user.findUnique({ where: { clerkId: user.id }, select: { id: true, subscription: true } }));
    if (!account) return { refused: "Please sign in again.", status: 401 };
    const rights = await rightsFor(account);
    if (rights.paused) return { refused: PAUSED, status: 403 };
    if (anyPlan || feature.some((f) => rights.features[f])) return { account };
    if (tryOf && rights.tries[tryOf] && (await canTry(account.id, tryOf, run))) return { account, trial: true };
    return { refused: rights.premium ? SWITCHED_OFF : locked, status: 403 };
  } catch (e) {
    console.error("🔴 Critic could not check the account", e);
    return { refused: "Your account could not be checked. Please try again in a moment.", status: 503 };
  }
};

/** Only small pictures made by our own page are passed to the AI. */
export const safeShot = (v: unknown) =>
  typeof v === "string" && v.length < 2_500_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : undefined;
