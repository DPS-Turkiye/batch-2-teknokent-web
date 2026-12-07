// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";

import { CancelMeetingForm } from "@/components/meetings/cancel-meeting-form";
import { useMeetingRemoval } from "@/hooks/use-meeting-removal";

/** The mentor's cancel, with how many copies of the session it reaches; the meeting stays on record. */
export function CancelMeetingConfirm({
  meetingId,
  onBack,
  onCancelled,
}: {
  meetingId: string;
  onBack: () => void;
  onCancelled: () => void;
}) {
  const t = useTranslations("mentorCalendar.modal.removal");
  const { removal, isChecking, error } = useMeetingRemoval(meetingId);
  return (
    <CancelMeetingForm
      meetingId={meetingId}
      onBack={onBack}
      onCancelled={onCancelled}
      // As with the delete it replaces, the mentor sees what the cancel reaches before it can be sent.
      ready={removal !== undefined}
      summary={
        <>
          {isChecking ? <p>{t("checking")}</p> : null}
          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-[#fdeaea] px-3 py-2 text-[#b42318]"
            >
              {error.message || t("failed")}
            </p>
          ) : null}
          {removal ? (
            <p>
              {t("count", {
                meetings: removal.meetingCount,
                teams: removal.teamCount,
                mentors: removal.mentorCount,
              })}
            </p>
          ) : null}
        </>
      }
    />
  );
}
