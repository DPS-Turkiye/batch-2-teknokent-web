// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { ModalDialog } from "@/components/common/modal-dialog";
import { SecondaryButton } from "@/components/common/secondary-button";
import { MentorRequestRefused } from "@/components/mentors/mentor-request-block";
import { MentorRequestDialog } from "@/components/mentors/mentor-request-dialog";
import { usePlanWithMentor } from "@/hooks/use-plan-with-mentor";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";
import { mentorFirstName } from "@/lib/mentor-profile-request";

/** A new request to the mentor of an open chat, filled in from the last one. */
export function PlanWithMentorDialog({
  mentorId,
  previous,
  onClose,
}: {
  mentorId: string;
  previous: MentorshipRequest | null;
  onClose: () => void;
}) {
  const t = useTranslations("generalChat.plan");
  const titleId = useId();
  const plan = usePlanWithMentor(mentorId, onClose);

  if (plan.isLoading || plan.isError || !plan.mentor) {
    return (
      <ModalDialog labelledBy={titleId} onClose={onClose}>
        <h2 id={titleId} className="text-lg font-semibold text-[#22262b]">
          {plan.isLoading
            ? t("loading")
            : plan.isError
              ? t("errorTitle")
              : t("unavailableTitle")}
        </h2>
        {plan.isLoading ? null : (
          <p className="text-sm text-[#676e78]">
            {plan.isError ? t("errorBody") : t("unavailableBody")}
          </p>
        )}
        <SecondaryButton onClick={onClose}>{t("close")}</SecondaryButton>
      </ModalDialog>
    );
  }
  if (plan.mentor.requestBlock) {
    return (
      <MentorRequestRefused
        block={plan.mentor.requestBlock}
        name={mentorFirstName(plan.mentor.fullName)}
        onClose={onClose}
      />
    );
  }
  return (
    <MentorRequestDialog
      mentor={plan.mentor}
      slots={plan.slots}
      startup={plan.startup}
      previous={previous}
      onClose={onClose}
      onSent={plan.onSent}
    />
  );
}
