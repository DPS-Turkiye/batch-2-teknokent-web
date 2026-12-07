// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { CancelMeetingForm } from "@/components/meetings/cancel-meeting-form";
import type { MeetingItem } from "@/interfaces/meeting";
import { isCancellableMeeting } from "@/lib/meeting-cancel";

/** A "cancel meeting" button that opens the cancel form in place; nothing shows once the meeting has started. */
export function CancelMeetingAction({ meeting }: { meeting: MeetingItem }) {
  const t = useTranslations("meetingCancel");
  const [open, setOpen] = useState(false);
  const formId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  if (!isCancellableMeeting(meeting)) return null;

  return (
    <div className="mt-3">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={open ? formId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border border-[#d4d8dd] px-4 py-1.5 text-[12.5px] text-[#b42318]"
      >
        {t("title")}
      </button>
      {open ? (
        <div id={formId} className="-mx-[18px] mt-3">
          <CancelMeetingForm
            meetingId={meeting.id}
            onBack={() => {
              setOpen(false);
              toggle.current?.focus();
            }}
            onCancelled={() => setOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
