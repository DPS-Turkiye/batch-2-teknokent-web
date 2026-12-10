"use client";

import { useTranslations } from "next-intl";
import { useId, type InputHTMLAttributes } from "react";

import type { usePersonalProfile } from "@/hooks/use-personal-profile";
import type { UserProfileInput } from "@/interfaces/user-profile";
import { PROFILE_INPUT_CLASS } from "@/lib/const/profile";
import { normalizePhoneInput } from "@/lib/phone";

type Profile = ReturnType<typeof usePersonalProfile>;

const PHONE_MAX_LENGTH = 32;
const TEXT_MAX_LENGTH = 255;

function ContactField({
  label,
  error,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error: string | undefined;
}) {
  const errorId = useId();
  return (
    <>
      <label className="block text-[11.5px] text-[#676e78]">
        {label}
        <input
          {...input}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={PROFILE_INPUT_CLASS}
        />
      </label>
      {error ? (
        <p id={errorId} role="alert" className="text-[11.5px] text-[#b3261e]">
          {error}
        </p>
      ) : null}
    </>
  );
}

/** The name, phone and LinkedIn a person edits on their own profile page, mentee or mentor. */
export function ContactFields({
  draft,
  fieldErrors,
  setField,
}: {
  draft: UserProfileInput;
  fieldErrors: Profile["fieldErrors"];
  setField: Profile["setField"];
}) {
  const t = useTranslations("profileSections");
  return (
    <>
      <ContactField
        label={t("fullName")}
        autoComplete="name"
        value={draft.fullName}
        maxLength={TEXT_MAX_LENGTH}
        error={fieldErrors.fullName}
        onChange={(event) => setField("fullName", event.target.value)}
      />
      <ContactField
        label={t("phone")}
        type="tel"
        autoComplete="tel"
        value={draft.phone ?? ""}
        maxLength={PHONE_MAX_LENGTH}
        error={fieldErrors.phone}
        // The backend refuses an empty string as a number; null is what clears it.
        onChange={(event) =>
          setField("phone", normalizePhoneInput(event.target.value) || null)
        }
      />
      <ContactField
        label={t("linkedin")}
        value={draft.linkedinUrl ?? ""}
        maxLength={TEXT_MAX_LENGTH}
        error={fieldErrors.linkedinUrl}
        onChange={(event) => setField("linkedinUrl", event.target.value)}
      />
    </>
  );
}
