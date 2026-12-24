"use server";

import { randomBytes } from "node:crypto";
import { client } from "@/lib/prisma";
import { criticAccount } from "@/lib/critic/access";
import { cleanReport } from "@/lib/critic/report";

export interface SharedItem { id: string; title: string; createdAt: string }
const MAX_SHARED = 200;

const trouble = (e: unknown, fallback: string) => {
  console.warn("Shared reports:", e instanceof Error ? e.message.trim().split("\n").pop() : e);
  // P2021: the table is not in this database yet.
  return (e as { code?: string })?.code === "P2021" ? "Sharing is not switched on yet: the database still needs its new table." : fallback;
};

/** Makes a page with this review that anyone with the link can read. */
export const shareReport = async (raw: unknown): Promise<{ id?: string; error?: string }> => {
  try {
    const who = await criticAccount();
    if (!who.account) return { error: who.refused };
    const report = cleanReport(raw);
    if (!report) return { error: "There is no report to share." };
    if ((await client.sharedReport.count({ where: { userId: who.account.id } })) >= MAX_SHARED) return { error: `You are sharing ${MAX_SHARED} reports. Stop sharing one first.` };
    // The link is the only key, so it must be impossible to guess.
    const id = randomBytes(16).toString("base64url");
    await client.sharedReport.create({ data: { id, userId: who.account.id, title: report.title, data: JSON.parse(JSON.stringify(report)) } });
    return { id };
  } catch (e) {
    return { error: trouble(e, "The report could not be shared. Please try again.") };
  }
};

/** Works without Premium too: people can always take back what they have shared. */
export const stopSharing = async (id: string): Promise<{ error?: string }> => {
  try {
    const who = await criticAccount({ anyPlan: true });
    if (!who.account) return { error: who.refused };
    await client.sharedReport.deleteMany({ where: { id: String(id), userId: who.account.id } });
    return {};
  } catch (e) {
    return { error: trouble(e, "The link could not be switched off. Please try again.") };
  }
};

export const mySharedReports = async (): Promise<SharedItem[]> => {
  try {
    const who = await criticAccount({ anyPlan: true });
    if (!who.account) return [];
    const rows = await client.sharedReport.findMany({ where: { userId: who.account.id }, orderBy: { createdAt: "desc" }, take: MAX_SHARED, select: { id: true, title: true, createdAt: true } });
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  } catch (e) {
    trouble(e, "");
    return [];
  }
};
