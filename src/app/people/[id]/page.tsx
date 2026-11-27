"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";

import { AppShell } from "@/components/hoc/app-shell";
import { PersonProfileView } from "@/components/profile/person-profile-view";
import { usePersonPage } from "@/hooks/use-person-page";
import { AppArea } from "@/types/app-area";

export default function PersonProfilePage() {
  const t = useTranslations("personProfile");
  const params = useParams<{ id: string }>();
  const page = usePersonPage(params.id);

  return (
    <AppShell
      active={AppArea.Home}
      menteeHome={page.menteeHome}
      mentorHome={page.mentorHome}
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-8 xl:px-[106px]">
        <nav className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#676e78]">
          <Link href={page.homeHref} className="hover:text-[#22262b]">
            {t("home")}
          </Link>
          <span>›</span>
          <span className="font-medium text-[#4a5059]">{t("profile")}</span>
        </nav>

        {page.redirecting ? (
          <p className="mt-10 text-sm text-[#858c96]">
            {page.redirectingOwn ? t("redirectingOwn") : t("redirecting")}
          </p>
        ) : page.isLoading ? (
          <p className="mt-10 text-sm text-[#858c96]">{t("loading")}</p>
        ) : !page.person ? (
          <p
            role="alert"
            className="mt-10 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {page.error ?? t("notFound")}
          </p>
        ) : null}
      </div>
      {page.person ? (
        <div className="mt-4">
          <PersonProfileView
            person={page.person}
            startupHref={page.startupHref}
            requests={page.requests}
            requestsFailed={page.requestsFailed}
          />
        </div>
      ) : null}
    </AppShell>
  );
}
