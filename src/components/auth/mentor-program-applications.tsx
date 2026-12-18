"use client";

// TEST UI: placeholder until the design team's screen; replace when it arrives.
import { useTranslations } from "next-intl";

import { ProgramMentorStatusChip } from "@/components/common/program-mentor-status-chip";
import { useMentorProgramApplications } from "@/hooks/use-mentor-program-applications";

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
              <ProgramMentorStatusChip status={application.status}>
                {t(`status.${application.status}`)}
              </ProgramMentorStatusChip>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
