"use client";

import { CreateMeetingDialog } from "@/components/mentor-dashboard/create-meeting-dialog";
import { usePlanWithMentee } from "@/hooks/use-plan-with-mentee";
import type { MentorshipRequest } from "@/interfaces/mentorship-request";

/** The mentor's meeting dialog with the person of an open chat already chosen. */
export function PlanWithMenteeDialog({
  request,
  onClose,
}: {
  request: MentorshipRequest;
  onClose: () => void;
}) {
  const plan = usePlanWithMentee(onClose);
  return (
    <CreateMeetingDialog
      mentorName={plan.mentorName}
      mentorships={[]}
      programs={[]}
      recipient={{
        mentorshipRequestId: request.id,
        label: [request.organizationName, request.requesterName]
          .filter(Boolean)
          .join(" · "),
      }}
      startAt={null}
      durationMinutes={plan.durationMinutes}
      isSaving={plan.isSaving}
      error={plan.error}
      onClose={onClose}
      onSubmit={plan.submit}
    />
  );
}
