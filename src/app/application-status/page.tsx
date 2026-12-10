"use client";

import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { ApplicationStatusTimeline } from "@/components/auth/application-status-timeline";
import { AuthShell } from "@/components/auth/auth-shell";
import { MentorProgramApplications } from "@/components/auth/mentor-program-applications";
import { SubmittedProfileSummary } from "@/components/auth/submitted-profile-summary";
import { MentorAccent } from "@/components/mentorships/mentor-accent";
import { useAccountStatus } from "@/hooks/use-account-status";
import { UserAccountStatus, UserRole } from "@/interfaces/session";

export default function ApplicationStatusPage() {
  const t = useTranslations("applicationStatus");
  const { account, isLoading, isSignedOut } = useAccountStatus();

  if (isLoading) {
    return (
      <AuthShell>
        <p className="py-12 text-center text-sm text-[#676e78]">
          {t("loading")}
        </p>
      </AuthShell>
    );
  }

  if (isSignedOut || !account) {
    return (
      <AuthShell>
        <div className="space-y-4 py-10 text-center">
          <h1 className="text-xl font-bold text-[#22262b]">
            {t("signedOutTitle")}
          </h1>
          <p className="text-sm text-[#676e78]">{t("signedOutBody")}</p>
          <Link
            href="/login"
            className="inline-flex rounded-xl bg-[#e86f22] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#c85816]"
          >
            {t("signIn")}
          </Link>
        </div>
      </AuthShell>
    );
  }

  const status = account.status ?? UserAccountStatus.Pending;
  const student = account.individualMentee ?? false;
  const mentor = account.role === UserRole.Mentor;
  const displayName = account.organizationName || account.fullName;

  return (
    <AuthShell>
      <MentorAccent enabled={mentor}>
        <div className="mx-auto w-full max-w-[620px] space-y-5 py-6">
          <section className="rounded-2xl border border-[#e4e7ea] bg-white p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#f1f2f4] text-sm font-bold text-[#858c96]">
                {displayName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-semibold">{displayName}</h1>
                  <span className="rounded-full bg-[var(--ms-accent-soft,#fdebdd)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ms-accent-strong,#c85816)]">
                    {t(`status.${status}`)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#858c96]">
                  {account.email}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#e4e7ea] bg-white p-5 sm:p-6">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[#a4aab2]">
              {t("process")}
            </h2>
            <ApplicationStatusTimeline status={status} student={student} />
          </section>

          {/* Each program's coordinator decides on a mentor's request on their own. */}
          {mentor ? <MentorProgramApplications /> : null}

          {/* A student's team of one is named after them, so it is not shown as a startup. */}
          <SubmittedProfileSummary
            organizationName={student ? null : account.organizationName}
          />

          {status === UserAccountStatus.Approved ? (
            <Link
              href="/login"
              className="inline-flex rounded-xl bg-[var(--ms-accent,#e86f22)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ms-accent-strong,#c85816)]"
            >
              {t("signIn")}
            </Link>
          ) : null}

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-1 text-xs font-semibold text-[var(--ms-accent,#e86f22)] hover:text-[var(--ms-accent-strong,#c85816)]"
          >
            <ArrowLeft className="size-3.5" />
            {t("home")}
          </Link>
        </div>
      </MentorAccent>
    </AuthShell>
  );
}
