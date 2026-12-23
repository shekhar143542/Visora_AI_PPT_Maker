import type { Metadata } from "next";
import { Landing } from "@/components/landing/Landing";

export const metadata: Metadata = {
  title: "Visora | AI presentation maker",
  description: "Describe your topic and Visora writes, designs and illustrates the slides. Edit everything, present in the browser, or export to PowerPoint and PDF.",
};

export default function Page() {
  return <Landing />;
}
