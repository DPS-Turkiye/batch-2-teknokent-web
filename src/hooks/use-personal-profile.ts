"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { SESSION_QUERY_KEY } from "@/components/providers/session-provider";
import { useEditableProfile } from "@/hooks/use-editable-profile";
import { MENTOR_PROFILE_QUERY_KEY } from "@/hooks/use-mentor-profile";
import type { UserProfile, UserProfileInput } from "@/interfaces/user-profile";
import { getUserProfile, saveUserProfile } from "@/lib/client/user-profile";
import { normalizePhoneInput } from "@/lib/phone";
import { validatePersonalProfile } from "@/lib/profile-validation";

export const PERSONAL_PROFILE_QUERY_KEY = ["personal-profile"] as const;

/** The free-text fields, so the form can drive them all through one setter. */
export type PersonalProfileField = Exclude<keyof UserProfileInput, "expertise">;

function toDraft(profile: UserProfile): UserProfileInput {
  return {
    fullName: profile.fullName,
    jobTitle: profile.jobTitle,
    // Stored before the number had a fixed form, spaces and all, it would fail the check and block every save.
    phone: normalizePhoneInput(profile.phone ?? "") || null,
    bio: profile.bio,
    linkedinUrl: profile.linkedinUrl,
    expertise: profile.expertise,
  };
}

export function usePersonalProfile() {
  const queryClient = useQueryClient();
  return useEditableProfile({
    queryKey: PERSONAL_PROFILE_QUERY_KEY,
    load: getUserProfile,
    save: saveUserProfile,
    toDraft,
    validate: validatePersonalProfile,
    // The name is also in the top bar and on a mentor's own profile.
    onSaved: () => {
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: MENTOR_PROFILE_QUERY_KEY,
        exact: true,
      });
    },
  });
}

/** The personal profile on a page that shows it and opens its fields on "Düzenle". */
export function usePersonalProfileEditor() {
  const profile = usePersonalProfile();
  const { discard } = profile;
  const [editing, setEditing] = useState(false);

  const startEditing = () => {
    discard();
    setEditing(true);
  };
  const cancelEditing = () => {
    discard();
    setEditing(false);
  };

  return {
    ...profile,
    // A successful save flips `saved`, which ends edit mode without an effect.
    isEditing: editing && !profile.saved,
    startEditing,
    cancelEditing,
  };
}
