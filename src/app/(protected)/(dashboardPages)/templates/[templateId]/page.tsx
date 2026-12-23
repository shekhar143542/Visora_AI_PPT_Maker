import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TemplateDetail } from "@/components/templates/TemplateDetail";
import { templateById } from "@/lib/templates";

type Props = { params: Promise<{ templateId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = templateById((await params).templateId);
  return { title: t ? `${t.name} template | Visora` : "Template not found" };
}

export default async function Page({ params }: Props) {
  const { templateId } = await params;
  if (!templateById(templateId)) notFound();
  return <TemplateDetail key={templateId} id={templateId} />;
}
