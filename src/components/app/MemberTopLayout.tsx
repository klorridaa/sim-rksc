"use client";

import * as React from "react";

import { AppShell } from "@/components/app/AppShell";

export default function MemberTopLayout({ children }: { children: React.ReactNode }) {
  return <AppShell variant="member">{children}</AppShell>;
}
