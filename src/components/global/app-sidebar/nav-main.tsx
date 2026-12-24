"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, Lock } from "lucide-react";
import { usePlan } from "@/components/plan/PlanProvider";
import { SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { Feature } from "@/lib/access-rules";
import { cn } from "@/lib/utils";

type Item = { title: string; url: string; icon: React.FC<React.SVGProps<SVGSVGElement>>; feature?: Feature };

const NavMain = ({ items }: { items: Item[] }) => {
  const pathname = usePathname();
  const plan = usePlan();
  return (
    <SidebarGroup className="p-0">
      <SidebarMenu className="gap-1">
        {items.map((item) => {
          const active = pathname === item.url || pathname.startsWith(`${item.url}/`);
          return (
            <SidebarMenuItem key={item.title}>
              {active && <span aria-hidden className="absolute -left-2 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-blue-600" />}
              <SidebarMenuButton asChild tooltip={item.title} isActive={active} className={cn("h-10 rounded-lg px-3 text-sm group-data-[collapsible=icon]:!px-2", active && "font-medium")}>
                <Link href={item.url} aria-current={active ? "page" : undefined}><item.icon className={cn(active && "text-blue-600 dark:text-blue-400")} /><span>{item.title}</span>{item.feature && (plan.trying(item.feature)
                  ? <span className="ml-auto rounded-md bg-blue-600/15 px-1.5 py-0.5 text-[11px] font-medium text-blue-600 group-data-[collapsible=icon]:hidden dark:text-blue-300">Try free</span>
                  : plan.can(item.feature)
                  ? plan.premium && <Crown aria-label="Premium" className="ml-auto !h-3.5 !w-3.5 text-amber-500 group-data-[collapsible=icon]:hidden" />
                  : <Lock aria-label="Locked" className="ml-auto !h-3.5 !w-3.5 text-muted-foreground group-data-[collapsible=icon]:hidden" />)}</Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
};

export default NavMain;
