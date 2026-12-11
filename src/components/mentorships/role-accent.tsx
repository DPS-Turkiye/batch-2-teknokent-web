"use client";

import type { ReactNode } from "react";

import { MentorAccent } from "@/components/mentorships/mentor-accent";
import { useSession } from "@/components/providers/session-provider";
import { UserRole } from "@/interfaces/session";

/** The signed-in role's accent for popups rendered outside AppShell, which cannot inherit it from there. */
export function RoleAccent({ children }: { children: ReactNode }) {
  const { session } = useSession();
  return (
    <MentorAccent enabled={session?.role === UserRole.Mentor}>
      {children}
    </MentorAccent>
  );
}
