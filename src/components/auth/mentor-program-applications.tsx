"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { useMentorProgramApplications } from "@/hooks/use-mentor-program-applications";
import { ProgramMentorStatus } from "@/interfaces/program";

const STATUS_TONE: Record<ProgramMentorStatus, string> = {
  [ProgramMentorStatus.Pending]:
    "bg-[var(--ms-accent-soft,#fdebdd)] text-[var(--ms-accent-strong,#c85816)]",
  [ProgramMentorStatus.Accepted]: "bg-[#e3f4ea] text-[#1f7a45]",
  [ProgramMentorStatus.Rejected]: "bg-[#f1f2f4] text-[#676e78]",
};

/** Each program a mentor chose, with that program coordinator's own decision. */
export function MentorProgramApplications() {
  const t = useTranslations("mentorProgramApplications");
  const { applications, isLoading, isError } = useMentorProgramApplications();

  return (
    <section
      aria-labelledby="mentor-program-applications-title"
      className="rounded-2xl border border-[#e4e7ea] bg-white p-5 sm:p-6"
    >
      <h2
        id="mentor-program-applications-title"
        className="text-[11px] font-semibold uppercase tracking-wider text-[#a4aab2]"
      >
        {t("title")}
      </h2>
      <p className="mt-2 text-xs leading-5 text-[#676e78]">{t("subtitle")}</p>
      {isLoading ? (
        <p className="mt-4 text-sm text-[#676e78]">{t("loading")}</p>
      ) : isError ? (
        <p role="alert" className="mt-4 text-sm text-[#c24135]">
          {t("failed")}
        </p>
      ) : applications.length === 0 ? (
        <p className="mt-4 text-sm text-[#676e78]">{t("empty")}</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {applications.map((application) => (
            <li
              key={application.programId}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#eef0f2] px-4 py-3"
            >
              <span className="min-w-0 truncate text-sm font-medium text-[#2b303a]">
                {application.programName}
              </span>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_TONE[application.status]}`}
              >
                {t(`status.${application.status}`)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
