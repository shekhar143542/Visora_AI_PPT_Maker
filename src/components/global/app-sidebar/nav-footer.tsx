"use client";

import React from "react";
import { UserButton, useUser } from "@clerk/nextjs";
import type { User } from "@/generated/prisma";
import { Crown } from "lucide-react";

const NavFooter = ({ prismaUser }: { prismaUser: User }) => {
  const { isLoaded, user } = useUser();
  return (
    <div className="flex h-12 items-center gap-3 rounded-xl px-1.5 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center">{isLoaded && user ? <UserButton /> : <span className="h-7 w-7 animate-pulse rounded-full bg-muted" />}</span>
      <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
        <p className="truncate text-sm font-medium">{user?.fullName || prismaUser.name}</p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          {prismaUser.subscription ? <><Crown className="h-3 w-3 text-amber-500" />Premium plan</> : "Free plan"}
        </p>
      </div>
    </div>
  );
};

export default NavFooter;
