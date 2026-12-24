import "server-only";
import { client } from "@/lib/prisma";
import { missing } from "@/lib/access";
import type { TryFeature } from "@/lib/access-rules";

/**
 * Free users may try some Premium tools once. A try is a line in Activity: "try:start:<tool>:<run>". The run is made up
 * by the page and stays the same while somebody works on that one recording or video, so a retry is not a second try.
 */
const RUN = /^[\w-]{8,64}$/, HOURS = 24;
const startOf = (tool: TryFeature) => `try:start:${tool}:`;
const mine = (kind: string | undefined, at: Date | undefined, tool: TryFeature, run: string) => kind === startOf(tool) + run && !!at && Date.now() - at.getTime() < HOURS * 3_600_000;

/** The tools whose free try is already used. */
export const usedTries = async (userId: string): Promise<TryFeature[]> => {
  const rows = await client.activity.findMany({ where: { userId, kind: { startsWith: "try:start:" } }, select: { kind: true } });
  return rows.map((r) => r.kind.split(":")[2] as TryFeature);
};

/** May this run go on? Yes while the try is unused, or when it is the run that used it. */
export const canTry = async (userId: string, tool: TryFeature, run = ""): Promise<boolean> => {
  try {
    const row = await client.activity.findFirst({ where: { userId, kind: { startsWith: startOf(tool) } } });
    return !row || mine(row.kind, row.at, tool, run);
  } catch (e) { if (missing(e)) return false; throw e; }
};

/** Uses the free try. Two requests at once cannot both get it, because they wait for each other. */
export const takeTry = async (userId: string, tool: TryFeature, run: string): Promise<boolean> => {
  if (!RUN.test(run)) return false;
  return client.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    const row = await tx.activity.findFirst({ where: { userId, kind: { startsWith: startOf(tool) } } });
    if (row) return mine(row.kind, row.at, tool, run);
    await tx.activity.create({ data: { userId, kind: startOf(tool) + run } });
    return true;
  }, { timeout: 15_000, maxWait: 10_000 });
};

/** Nothing came out of it, so the try is not used after all. */
export const giveTryBack = async (userId: string, tool: TryFeature, run: string) => {
  try {
    if (await client.activity.count({ where: { userId, kind: `try:use:${tool}:${run}` } })) return;
    await client.activity.deleteMany({ where: { userId, kind: startOf(tool) + run } });
  } catch (e) { console.error("Could not give back a free try", e); }
};

/** How often a part of the free try may be repeated. Keeps one try from becoming endless use. */
export const spend = async (userId: string, what: string, most: number): Promise<boolean> => {
  const kind = `try:use:${what}`;
  if ((await client.activity.count({ where: { userId, kind } })) >= most) return false;
  await client.activity.create({ data: { userId, kind } });
  return true;
};
export const TOO_OFTEN = "Your free try has reached its limit. With Premium you can go on.";
