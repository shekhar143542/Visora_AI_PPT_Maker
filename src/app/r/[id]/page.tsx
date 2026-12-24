import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReportView } from "@/components/critic/ReportView";
import { cleanReport } from "@/lib/critic/report";
import { client } from "@/lib/prisma";

/** Always read fresh, so a link stops working the moment its owner stops sharing. */
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const read = cache(async (id: string) => {
  if (!/^[\w-]{22}$/.test(id)) return null;
  const row = await client.sharedReport.findUnique({ where: { id }, select: { data: true, createdAt: true } });
  const report = row && cleanReport(row.data);
  return report ? { report, date: row.createdAt } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await read((await params).id).catch(() => null);
  // Shared with the people who have the link, not with search engines.
  const robots = { index: false, follow: false };
  if (!found) return { title: "Report not available | Visora", robots };
  const title = `Review of ${found.report.title}`, description = `Score ${found.report.score} of 100. ${found.report.slides.length} slides reviewed by Visora's AI Critic.`;
  return { title: `${title} | Visora`, description, robots, referrer: "no-referrer", openGraph: { title, description, type: "article" } };
}

export default async function Page({ params }: Props) {
  const found = await read((await params).id);
  if (!found) notFound();
  return <ReportView report={found.report} date={found.date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} />;
}
