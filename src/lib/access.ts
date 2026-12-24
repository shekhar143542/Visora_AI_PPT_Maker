import "server-only";
import { client } from "@/lib/prisma";
import { cleanFeatures, cleanGlobal, cleanLimits, rightsOf, type Rights } from "@/lib/access-rules";

export type Account = { id: string; subscription: boolean | null };
export const PAUSED = "Your account is paused. Please contact Visora.";
export const SWITCHED_OFF = "This feature is not available for your account right now.";

/** P2021, P2022: the admin tables are not in this database. Then everybody has what the plan says. */
export const missing = (e: unknown) => ["P2021", "P2022"].includes((e as { code?: string })?.code ?? "");

/** What this user may do at this moment. Read from the database every time, so a change by the admin works at once. */
export const rightsFor = async (user: Account): Promise<Rights> => {
  try {
    const [rule, all] = await Promise.all([client.access.findUnique({ where: { userId: user.id } }), client.setting.findUnique({ where: { key: "features" } })]);
    return rightsOf(user.subscription, rule && { premiumUntil: rule.premiumUntil, paused: rule.paused, features: cleanFeatures(rule.features), limits: cleanLimits(rule.limits) }, cleanGlobal(all?.value));
  } catch (e) {
    if (missing(e)) return rightsOf(user.subscription, null, {});
    throw e;
  }
};

export type Kind = "outline" | "deck" | "edit" | "image" | "critic" | "rehearsal" | "video";
/** Remembers that an AI tool was used, for the admin's overview. It must never stop the work itself. */
export const remember = async (userId: string, kind: Kind) => {
  await client.activity.create({ data: { userId, kind } }).catch((e) => { if (!missing(e)) console.warn("Activity was not saved:", e instanceof Error ? e.message.trim().split("\n").pop() : e); });
};
