import "server-only";
import { currentUser } from "@clerk/nextjs/server";
import { client } from "@/lib/prisma";

export const CRITIC_LOCKED = "The AI Presentation Critic is part of Premium.";

type Access = { account: { id: string }; refused?: undefined; status?: undefined } | { account?: undefined; refused: string; status: 401 | 403 | 503 };

/** The signed-in account, if it has Premium. Every AI call of the Critic asks this first. */
export const criticAccount = async ({ anyPlan = false, locked = CRITIC_LOCKED } = {}): Promise<Access> => {
  try {
    const user = await currentUser();
    const account = user && (await client.user.findUnique({ where: { clerkId: user.id }, select: { id: true, subscription: true } }));
    if (!account) return { refused: "Please sign in again.", status: 401 };
    return account.subscription || anyPlan ? { account } : { refused: locked, status: 403 };
  } catch (e) {
    console.error("🔴 Critic could not check the account", e);
    return { refused: "Your account could not be checked. Please try again in a moment.", status: 503 };
  }
};

/** Only small pictures made by our own page are passed to the AI. */
export const safeShot = (v: unknown) =>
  typeof v === "string" && v.length < 2_500_000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : undefined;
