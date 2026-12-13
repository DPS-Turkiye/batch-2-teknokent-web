"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { ContactFields } from "@/components/profile/contact-fields";
import { ProfileCard } from "@/components/profile/profile-card";
import { usePersonalProfileEditor } from "@/hooks/use-personal-profile";
import {
  PROFILE_BUTTON_TEXT_CLASS,
  PROFILE_EMPTY_CLASS,
  PROFILE_ROW_CLASS,
} from "@/lib/const/profile";

const labelClass = "text-[12px] text-[#676e78]";
const valueClass = "min-w-0 truncate text-right font-medium text-[#22262b]";
const hintClass = "text-[11.5px] leading-[18px] text-[#858c96]";

/**
 * The mentor's account details: name, phone and LinkedIn. Saved on their own, not with the mentor profile around
 * them, as they belong to the account and go to another endpoint.
 */
export function PersonalInfoCard({ email }: { email: string | null }) {
  const t = useTranslations("mentorProfile");
  const fields = useTranslations("profileSections");
  const profile = usePersonalProfileEditor();
  const { draft, isEditing } = profile;
  const formRef = useRef<HTMLFormElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const title = t("personal.title");

  // Düzenle and the form replace each other, so focus moves to the one now on screen.
  useEffect(() => {
    if (isEditing) formRef.current?.querySelector("input")?.focus();
    else if (wasEditing.current) editRef.current?.focus();
    wasEditing.current = isEditing;
  }, [isEditing]);

  if (!draft) {
    return (
      <ProfileCard title={title}>
        <p className={PROFILE_EMPTY_CLASS}>
          {profile.isLoading ? t("personal.loading") : fields("loadFailed")}
        </p>
      </ProfileCard>
    );
  }

  if (isEditing) {
    return (
      <ProfileCard title={title}>
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            profile.save();
          }}
          className="flex flex-col gap-3"
        >
          <ContactFields
            draft={draft}
            fieldErrors={profile.fieldErrors}
            setField={profile.setField}
          />
          <p className={hintClass}>{t("personal.phoneHint")}</p>
          <p className={hintClass}>{t("personal.emailHint")}</p>
          {profile.saveError ? (
            <p role="alert" className="text-[12px] text-[#b3261e]">
              {profile.saveError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={profile.cancelEditing}
              disabled={profile.isSaving}
              className={`rounded-full border border-[#d4d8dd] bg-white px-4 py-2 text-[#4a5059] disabled:opacity-50 ${PROFILE_BUTTON_TEXT_CLASS}`}
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={!profile.canSave}
              className={`rounded-full bg-[#26a4ff] px-4 py-2 text-white disabled:bg-[#c9cdd2] ${PROFILE_BUTTON_TEXT_CLASS}`}
            >
              {profile.isSaving ? t("saving") : t("save")}
            </button>
          </div>
        </form>
      </ProfileCard>
    );
  }

  return (
    <ProfileCard
      title={title}
      action={
        <button
          ref={editRef}
          type="button"
          onClick={profile.startEditing}
          aria-label={t("editSection", { title })}
          className={`text-[#26a4ff] ${PROFILE_BUTTON_TEXT_CLASS}`}
        >
          {t("edit")}
        </button>
      }
    >
      <dl className="flex flex-col gap-3">
        {[
          { label: fields("fullName"), value: draft.fullName },
          { label: t("personal.email"), value: email },
          { label: fields("phone"), value: draft.phone },
          { label: fields("linkedin"), value: draft.linkedinUrl },
        ].map((row) => (
          <div key={row.label} className={PROFILE_ROW_CLASS}>
            <dt className={labelClass}>{row.label}</dt>
            <dd className={valueClass}>{row.value || "—"}</dd>
          </div>
        ))}
      </dl>
    </ProfileCard>
  );
}
