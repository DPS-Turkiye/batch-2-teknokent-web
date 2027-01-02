import type { UserAccountStatus } from "@/interfaces/session";

export type OrganizationMember = {
  id: string;
  /** Null for a mentor of the startup, who never gets a member's e-mail. */
  email: string | null;
  fullName: string;
  role: string;
  status: UserAccountStatus;
  organizationId?: string;
  /** Null for a personal team (Organization.visibleName), which is never shown as a team. */
  organizationName?: string | null;
  jobTitle?: string | null;
  founder?: boolean;
  joinedAt?: string | null;
};

export type OrganizationMemberInput = {
  fullName: string;
  email: string;
  jobTitle?: string | undefined;
};

export type OrganizationMemberUpdate = {
  fullName: string;
  jobTitle?: string | undefined;
};

/** A teammate listed at signup who has not joined with the invite code yet. */
export type OrganizationPendingMember = {
  id: string;
  fullName: string;
  jobTitle: string | null;
  email: string | null;
  createdAt: string;
};
