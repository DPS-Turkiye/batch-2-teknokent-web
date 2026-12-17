// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";

import { ProgramMentorStatusChip } from "@/components/common/program-mentor-status-chip";
import { useMentorProgramJoin } from "@/hooks/use-mentor-program-join";

const BUTTON_TEXT = "text-[12.5px] font-medium leading-[19px]";
const OUTLINE_BUTTON = `rounded-full border border-[#d4d8dd] bg-white px-4 py-2 text-[#4a5059] disabled:opacity-50 ${BUTTON_TEXT}`;
const PRIMARY_BUTTON = `rounded-full bg-[#26a4ff] px-4 py-2 text-white disabled:bg-[#c9cdd2] ${BUTTON_TEXT}`;

/**
 * The mentor's programs with each coordinator's decision, and a way to ask to join more of them. `mentorId` is the
 * mentor's account id, which their mentor profile shares.
 */
export function MentorProgramJoinCard({ mentorId }: { mentorId: string }) {
  const t = useTranslations("mentorProgramJoin");
  const join = useMentorProgramJoin(mentorId);
  const headingId = useId();
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const wasPicking = useRef(join.isPicking);

  // The button and the picker replace each other, so focus would fall back to the page; it moves to whichever
  // one just appeared.
  useEffect(() => {
    if (wasPicking.current === join.isPicking) return;
    wasPicking.current = join.isPicking;
    if (join.isPicking) {
      pickerRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    } else {
      openButtonRef.current?.focus();
    }
  }, [join.isPicking]);

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-[#e4e7ea] bg-white px-5 py-[18px]"
    >
      <h2
        id={headingId}
        className="text-[15px] font-semibold leading-[23px] text-[#22262b]"
      >
        {t("title")}
      </h2>
      {join.isLoading ? (
        <p role="status" className="text-xs text-[#858c96]">
          {t("loading")}
        </p>
      ) : join.isError ? (
        <p role="alert" className="text-xs text-[#a65a15]">
          {t("loadFailed")}
        </p>
      ) : (
        <>
          {join.memberships.length === 0 ? (
            <p className="text-xs text-[#858c96]">{t("empty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {join.memberships.map((membership) => (
                <li
                  key={membership.programId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#e4e7ea] px-3 py-2.5"
                >
                  <span className="min-w-0 truncate text-[13px] font-medium text-[#22262b]">
                    {membership.programName}
                  </span>
                  <ProgramMentorStatusChip status={membership.status}>
                    {t(`status.${membership.status}`)}
                  </ProgramMentorStatusChip>
                </li>
              ))}
            </ul>
          )}

          {join.isPicking ? (
            <div
              ref={pickerRef}
              className="flex flex-col gap-3 rounded-lg bg-[#f8f9fa] p-3"
            >
              {join.joinable.length === 0 ? (
                <p className="text-xs text-[#858c96]">{t("noneOpen")}</p>
              ) : (
                <fieldset className="flex flex-col gap-2">
                  <legend className="text-[12.5px] font-medium text-[#22262b]">
                    {t("pickLegend")}
                  </legend>
                  {join.joinable.map((program) => (
                    <label
                      key={program.id}
                      className="flex items-center gap-2 text-[13px] text-[#22262b]"
                    >
                      <input
                        type="checkbox"
                        checked={join.picked.includes(program.id)}
                        onChange={() => join.togglePick(program.id)}
                        disabled={join.isSending}
                      />
                      {program.name}
                    </label>
                  ))}
                  <p className="text-[11.5px] text-[#676e78]">
                    {t("pickHint")}
                  </p>
                </fieldset>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={join.closePicker}
                  disabled={join.isSending}
                  className={OUTLINE_BUTTON}
                >
                  {t("cancel")}
                </button>
                {join.joinable.length > 0 ? (
                  <button
                    type="button"
                    onClick={join.send}
                    disabled={!join.canSend}
                    className={PRIMARY_BUTTON}
                  >
                    {join.isSending ? t("sending") : t("send")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : (
            <button
              ref={openButtonRef}
              type="button"
              onClick={join.openPicker}
              className={`self-start ${OUTLINE_BUTTON}`}
            >
              {t("open")}
            </button>
          )}
        </>
      )}
    </section>
  );
}
