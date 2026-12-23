import type { Metadata } from "next";
import { Marketplace } from "@/components/templates/Marketplace";

export const metadata: Metadata = { title: "Templates | Visora" };
export default function Page() {
  return <Marketplace />;
}
