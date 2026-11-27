import type { UserRole } from "@/interfaces/session";

/**
 * GET /api/users/{id}/public-profile: what a profile picture opens. No e-mail, phone or contact preferences on
 * purpose, so a mentor can open a mentee without reading how to reach them.
 */
export type PersonPublicProfile = {
  id: string;
  fullName: string;
  role: UserRole;
  jobTitle: string | null;
  organizationId: string | null;
  /** Null for a personal team (Organization.visibleName), which is never shown as a team. */
  organizationName: string | null;
  personalOrganization: boolean;
  bio: string | null;
  linkedinUrl: string | null;
  expertise: string[];
};
