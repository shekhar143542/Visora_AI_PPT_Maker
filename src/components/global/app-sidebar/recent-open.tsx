"use client";

import React from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { ProjectName } from "@/components/dashboard/CommandSearch";

const RecentOpen = ({ recentProjects }: { recentProjects: ProjectName[] }) =>
  recentProjects.length ? (
    <SidebarGroup className="p-0 group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className="px-3 text-xs font-medium">Recent</SidebarGroupLabel>
      <SidebarMenu className="gap-0.5">
        {recentProjects.map((p) => (
          <SidebarMenuItem key={p.id}>
            <SidebarMenuButton asChild className="h-9 rounded-lg px-3 text-[13px] text-sidebar-foreground/75">
              <Link href={`/presentation/${p.id}`} title={p.title}><FileText className="opacity-60" /><span className="truncate">{p.title}</span></Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  ) : null;

export default RecentOpen;
