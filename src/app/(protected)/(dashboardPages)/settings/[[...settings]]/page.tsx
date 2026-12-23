"use client";

import React from "react";
import { UserProfile } from "@clerk/nextjs";
import { dark } from "@clerk/themes";
import { useTheme } from "next-themes";

const Settings = () => {
  const { resolvedTheme } = useTheme();
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mb-7 mt-1 text-sm text-muted-foreground">Your profile, sign-in methods and security.</p>
      <UserProfile path="/settings" routing="path" appearance={{ baseTheme: resolvedTheme === "light" ? undefined : dark, elements: { rootBox: "w-full", cardBox: "w-full max-w-5xl shadow-none border rounded-2xl" } }} />
    </div>
  );
};

export default Settings;
