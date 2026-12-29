// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { useAddMeetLink } from "@/hooks/use-add-meet-link";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import type { MeetingItem } from "@/interfaces/meeting";
import { canAddMeetLink } from "@/lib/meet-link";

type AddMeetLinkProps = { meeting: MeetingItem; className?: string };

/** Shows only while the meeting may be given a link by hand; see `canAddMeetLink`. */
export function AddMeetLink(props: AddMeetLinkProps) {
  const now = useMinuteClock();
  return canAddMeetLink(props.meeting, now) ? (
    <AddMeetLinkForm key={props.meeting.id} {...props} />
  ) : null;
}

function AddMeetLinkForm({ meeting, className = "mt-2" }: AddMeetLinkProps) {
  const t = useTranslations("meetLink");
  const id = useId();
  const add = useAddMeetLink(meeting);

  return (
    <form
      noValidate
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (add.canSave) add.save();
      }}
    >
      <label htmlFor={id} className="block text-xs text-[#4a5059]">
        {t("addLabel")}
      </label>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <input
          id={id}
          type="url"
          value={add.link}
          onChange={(event) => add.setLink(event.target.value)}
          aria-invalid={add.error !== ""}
          aria-describedby={add.error ? `${id}-error` : undefined}
          placeholder="https://meet.google.com/xxx-yyyy-zzz"
          className="min-h-9 min-w-0 flex-1 basis-[180px] rounded-lg border border-[#d4d8dd] px-3 text-[13px] text-[#22262b]"
        />
        <button
          type="submit"
          disabled={!add.canSave}
          className="min-h-9 rounded-full border border-[#d4d8dd] px-4 text-[12.5px] font-medium text-[#22262b] disabled:opacity-50"
        >
          {add.isSaving ? t("adding") : t("add")}
        </button>
      </div>
      {add.error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-xs text-[#b42318]"
        >
          {add.error}
        </p>
      ) : null}
    </form>
  );
}
