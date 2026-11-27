import { useTranslations } from "next-intl";
import Link from "next/link";

import { PhotoAvatar } from "@/components/common/avatar";
import { ProfileCard } from "@/components/profile/profile-card";
import type { PersonPublicProfile } from "@/interfaces/person-public-profile";
import {
  PROFILE_CHIP_CLASSES,
  PROFILE_LINK_CLASS,
  PROFILE_ROW_CLASS,
} from "@/lib/const/profile";
import { ProfileChipTone } from "@/lib/personal-profile";
import { initials } from "@/lib/utils";
import type { PersonRequestRow } from "@/types/person-page";

/** What a profile picture opens: never an e-mail, phone or document (Trello #90). */
export function PersonProfileView({
  person,
  startupHref,
  requests,
  requestsFailed = false,
}: {
  person: PersonPublicProfile;
  startupHref: string | null;
  /** The requests this person sent the signed-in mentor; null for anyone else, or until the list arrives. */
  requests: PersonRequestRow[] | null;
  requestsFailed?: boolean;
}) {
  const t = useTranslations("personProfile");
  const tStatus = useTranslations("requestStatus");
  const fullName = person.fullName;
  const jobTitle = person.jobTitle ?? "";
  const subtitle = [jobTitle, person.organizationName]
    .filter(Boolean)
    .join(" · ");
  const expertise = person.expertise;

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-[22px] px-4 pb-[72px] pt-3 sm:px-8 xl:px-[106px]">
      <header className="flex min-w-0 items-center gap-[18px]">
        <PhotoAvatar
          initials={initials(fullName)}
          photoUrl={null}
          className="size-[88px] shrink-0 text-[26px]"
          label={t("photoLabel", { name: fullName })}
        />
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="break-words text-[28px] font-semibold leading-[1.5] text-[#22262b]">
            {fullName}
          </h1>
          {subtitle ? (
            <p className="text-[13.5px] leading-[21px] text-[#676e78]">
              {subtitle}
            </p>
          ) : null}
          <ul className="flex flex-wrap gap-2">
            <li
              className={`rounded-full border px-3 py-[5px] text-xs font-medium leading-[19px] ${PROFILE_CHIP_CLASSES[ProfileChipTone.Neutral]}`}
            >
              {t(`roles.${person.role}`)}
            </li>
          </ul>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-[18px]">
          <ProfileCard title={t("about")}>
            <p className="whitespace-pre-line text-[13px] leading-5 text-[#4a5059]">
              {person.bio?.trim() || t("noBio")}
            </p>
          </ProfileCard>
          {expertise.length > 0 ? (
            <ProfileCard title={t("expertise")}>
              <ul className="flex flex-wrap gap-2">
                {expertise.map((item) => (
                  <li
                    key={item}
                    className={`rounded-full border px-3 py-[5px] text-xs font-medium leading-[19px] ${PROFILE_CHIP_CLASSES[ProfileChipTone.Program]}`}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </ProfileCard>
          ) : null}
          {person.organizationName ? (
            <ProfileCard
              title={t("startup")}
              action={
                startupHref ? (
                  <Link href={startupHref} className={PROFILE_LINK_CLASS}>
                    {t("startupLink")}
                  </Link>
                ) : undefined
              }
            >
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-[#eef7f0] text-[13px] font-semibold text-[#3f7d5a]"
                >
                  {initials(person.organizationName)}
                </span>
                <p className="truncate text-[14px] font-medium leading-[22px] text-[#22262b]">
                  {person.organizationName}
                </p>
              </div>
            </ProfileCard>
          ) : null}
          {requests || requestsFailed ? (
            // TEST UI: placeholder until the design team's screen; replace when it arrives.
            <ProfileCard title={t("requests")}>
              {!requests ? (
                <p role="alert" className="text-[13px] leading-5 text-red-700">
                  {t("requestsFailed")}
                </p>
              ) : requests.length === 0 ? (
                <p className="text-[13px] leading-5 text-[#676e78]">
                  {t("noRequests")}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-[#f0f2f4]">
                  {requests.map((request) => (
                    <li key={request.id}>
                      <Link
                        href={request.href}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 hover:bg-[#f9fafb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#26a4ff]"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-[13.5px] font-medium leading-5 text-[#22262b]">
                            {request.topic}
                          </span>
                          <span className="block text-[12px] leading-[18px] text-[#676e78]">
                            {request.date}
                          </span>
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-3 py-[5px] text-xs font-medium leading-[19px] ${PROFILE_CHIP_CLASSES[ProfileChipTone.Neutral]}`}
                        >
                          {tStatus(`badge.${request.status}`)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </ProfileCard>
          ) : null}
        </div>
        <aside className="flex flex-col gap-[18px]">
          <ProfileCard title={t("details")}>
            <dl className="flex flex-col gap-3">
              <div className={PROFILE_ROW_CLASS}>
                <dt className="text-[12px] text-[#676e78]">{t("role")}</dt>
                <dd className="text-right font-medium text-[#4a5059]">
                  {jobTitle || "—"}
                </dd>
              </div>
              {person.linkedinUrl ? (
                <div className={PROFILE_ROW_CLASS}>
                  <dt className="text-[12px] text-[#676e78]">
                    {t("linkedin")}
                  </dt>
                  <dd>
                    <a
                      href={person.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={PROFILE_LINK_CLASS}
                    >
                      {t("linkedinOpen")}
                    </a>
                  </dd>
                </div>
              ) : null}
            </dl>
          </ProfileCard>
        </aside>
      </div>
    </main>
  );
}
