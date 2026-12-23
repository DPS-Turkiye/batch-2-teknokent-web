// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useLocale, useTranslations } from "next-intl";

import {
  EmptyNote,
  OutlineButton,
  PageHeading,
  QueryNotice,
  ScrollTable,
  StatusChip,
} from "@/components/admin/admin-ui";
import { ListPagination } from "@/components/common/list-pagination";
import { ModalDialog } from "@/components/common/modal-dialog";
import { useCoordinatorMeetings } from "@/hooks/use-coordinator-meetings";
import type {
  CoordinatorMeetingDetail,
  CoordinatorMeetingRow,
  MeetingListStatus,
} from "@/interfaces/coordinator-meetings";
import {
  meetingRatingRows,
  meetingStatusTone,
  meetingTypeKeys,
} from "@/lib/coordinator-meetings";
import { formatDateTime } from "@/lib/utils";

const fieldClass =
  "h-9 rounded-xl border border-[#e4e7ea] bg-white px-3 text-[13px] text-[#22262b] outline-none focus:border-[#26a4ff]";
const labelClass = "flex flex-col gap-1 text-[12px] text-[#676e78]";
const cellClass = "px-4 py-3 align-top";

function StatusBadge({ status }: { status: MeetingListStatus }) {
  const t = useTranslations("coordinatorMeetings.statuses");
  return <StatusChip tone={meetingStatusTone(status)}>{t(status)}</StatusChip>;
}

function MeetingType({ row }: { row: CoordinatorMeetingRow }) {
  const t = useTranslations("coordinatorMeetings");
  const keys = meetingTypeKeys(row.mode, row.cadence);
  if (keys.length === 0) {
    return <span className="text-[#aeb4bc]">{t("unknownType")}</span>;
  }
  return <>{keys.map((key) => t(`types.${key}`)).join(" · ")}</>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 py-1.5 text-[13px]">
      <dt className="text-[#858c96]">{label}</dt>
      <dd className="text-[#22262b]">{value}</dd>
    </div>
  );
}

function MeetingDetailDialog({
  detail,
  isLoading,
  error,
  onClose,
}: {
  detail: CoordinatorMeetingDetail | null;
  isLoading: boolean;
  error: Error | null;
  onClose: () => void;
}) {
  const t = useTranslations("coordinatorMeetings");
  const tRatings = useTranslations("meetingRatings");
  const tMentor = useTranslations("mentorEvaluation");
  const locale = useLocale();
  const notGiven = t("detail.notGiven");

  return (
    <ModalDialog
      labelledBy="coordinator-meeting-detail-title"
      onClose={onClose}
      dismissOnBackdrop
      panelClassName="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id="coordinator-meeting-detail-title"
          className="text-[18px] font-semibold text-[#22262b]"
        >
          {t("detail.title")}
        </h2>
        <OutlineButton onClick={onClose}>{t("detail.close")}</OutlineButton>
      </div>

      {detail ? (
        <>
          <StatusBadge status={detail.meeting.status} />
          <dl>
            <DetailRow
              label={t("columns.date")}
              value={formatDateTime(detail.meeting.scheduledAt, locale)}
            />
            <DetailRow
              label={t("columns.duration")}
              value={t("minutes", { count: detail.meeting.durationMinutes })}
            />
            <DetailRow
              label={t("columns.program")}
              value={detail.meeting.programName}
            />
            <DetailRow
              label={t("columns.mentor")}
              value={detail.meeting.mentorName ?? t("noMentor")}
            />
            <DetailRow
              label={t("columns.team")}
              value={detail.meeting.organizationName}
            />
            <DetailRow
              label={t("detail.requester")}
              value={detail.requesterName ?? notGiven}
            />
            <DetailRow
              label={t("columns.topic")}
              value={detail.meeting.topic ?? notGiven}
            />
            <DetailRow
              label={t("detail.goal")}
              value={detail.goal ?? notGiven}
            />
            <div className="grid grid-cols-[140px_1fr] gap-3 py-1.5 text-[13px]">
              <dt className="text-[#858c96]">{t("columns.type")}</dt>
              <dd className="text-[#22262b]">
                <MeetingType row={detail.meeting} />
              </dd>
            </div>
            {detail.heldConfirmedAt ? (
              <DetailRow
                label={t("detail.heldConfirmedAt")}
                value={formatDateTime(detail.heldConfirmedAt, locale)}
              />
            ) : null}
            {detail.noShowAt ? (
              <DetailRow
                label={t("detail.noShowAt")}
                value={formatDateTime(detail.noShowAt, locale)}
              />
            ) : null}
          </dl>

          <section aria-labelledby="coordinator-meeting-ratings">
            <h3
              id="coordinator-meeting-ratings"
              className="text-[14px] font-semibold text-[#22262b]"
            >
              {t("detail.ratings")}
            </h3>
            {detail.ratings.length === 0 ? (
              <p className="mt-2 text-[13px] text-[#858c96]">
                {t("detail.noRatings")}
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {detail.ratings.map((rating) => (
                  <li
                    key={`${rating.side}-${rating.submittedAt}`}
                    className="rounded-2xl border border-[#f0f2f4] px-4 py-3"
                  >
                    <p className="text-[12.5px] font-medium text-[#676e78]">
                      {t(`detail.sides.${rating.side}`)}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {meetingRatingRows(rating).map((row) => (
                        <li
                          key={row.labelKey}
                          className="rounded-full border border-[#e9ecef] px-2.5 py-1 text-[12px] text-[#676e78]"
                        >
                          {tRatings(row.labelKey)}{" "}
                          <span className="font-medium text-[#22262b]">
                            {row.clarity
                              ? tMentor(`clarityOption.${row.clarity}`)
                              : tRatings("details.rating", {
                                  rating: row.rating,
                                })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-[12px] text-[#858c96]">{t("detail.privacy")}</p>
        </>
      ) : (
        <QueryNotice isLoading={isLoading} error={error} />
      )}
    </ModalDialog>
  );
}

/** One list of past and planned meetings for coordinators (their programs) and admins (every program). */
export function CoordinatorMeetingsView() {
  const t = useTranslations("coordinatorMeetings");
  const locale = useLocale();
  const list = useCoordinatorMeetings();

  return (
    <div className="space-y-6">
      <PageHeading title={t("title")} subtitle={t("subtitle")} />

      <div className="flex flex-wrap items-end gap-3">
        <label className={labelClass}>
          {t("filters.from")}
          <input
            type="date"
            value={list.from}
            onChange={(event) => list.setFrom(event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {t("filters.to")}
          <input
            type="date"
            value={list.to}
            onChange={(event) => list.setTo(event.target.value)}
            className={fieldClass}
          />
        </label>
        <label className={labelClass}>
          {t("filters.program")}
          <select
            value={list.filters.programId ?? ""}
            onChange={(event) => list.setProgram(event.target.value)}
            className={fieldClass}
          >
            <option value="">{t("filters.allPrograms")}</option>
            {list.programs.map((program) => (
              <option key={program.id} value={program.id}>
                {program.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("filters.mentor")}
          <select
            value={list.filters.mentorId ?? ""}
            onChange={(event) => list.setMentor(event.target.value)}
            className={fieldClass}
          >
            <option value="">{t("filters.allMentors")}</option>
            {list.mentors.map((mentor) => (
              <option key={mentor.id} value={mentor.id}>
                {mentor.name}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          {t("filters.status")}
          <select
            value={list.filters.status ?? ""}
            onChange={(event) => list.setStatus(event.target.value)}
            className={fieldClass}
          >
            <option value="">{t("filters.allStatuses")}</option>
            {list.statuses.map(({ status, count }) => (
              <option key={status} value={status}>
                {t("filters.statusOption", {
                  label: t(`statuses.${status}`),
                  count,
                })}
              </option>
            ))}
          </select>
        </label>
        <OutlineButton onClick={list.resetFilters}>
          {t("filters.reset")}
        </OutlineButton>
        <OutlineButton onClick={list.exportFile} disabled={!list.canExport}>
          {t("downloadXlsx")}
        </OutlineButton>
      </div>

      {list.rangeValid ? null : (
        <p role="alert" className="text-sm text-[#d9464b]">
          {t("filters.rangeInvalid")}
        </p>
      )}

      {!list.rangeValid ? null : list.isLoading || list.error ? (
        <QueryNotice isLoading={list.isLoading} error={list.error} />
      ) : (
        <div
          aria-busy={list.isRefreshing}
          className={`space-y-3 transition-opacity ${list.isRefreshing ? "opacity-60" : ""}`}
        >
          {list.total > 0 ? (
            <p className="text-[12.5px] text-[#858c96]">
              {t("count", { count: list.total })}
            </p>
          ) : null}
          <ScrollTable minWidth={1100}>
            {list.meetings.length === 0 ? (
              <EmptyNote>{t("empty")}</EmptyNote>
            ) : (
              <table
                aria-label={t("tableLabel")}
                className="w-full text-left text-[13px]"
              >
                <thead className="text-[12px] text-[#858c96]">
                  <tr>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.date")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.duration")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.program")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.mentor")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.team")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.topic")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.type")}
                    </th>
                    <th scope="col" className={`${cellClass} font-medium`}>
                      {t("columns.status")}
                    </th>
                    <th scope="col" className={cellClass}>
                      <span className="sr-only">{t("open")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.meetings.map((row) => {
                    const date = formatDateTime(row.scheduledAt, locale);
                    return (
                      <tr key={row.id} className="border-t border-[#f1f3f5]">
                        <td className={`${cellClass} text-[#22262b]`}>
                          {date}
                        </td>
                        <td className={cellClass}>
                          {t("minutes", { count: row.durationMinutes })}
                        </td>
                        <td className={cellClass}>{row.programName}</td>
                        <td className={cellClass}>
                          {row.mentorName ?? t("noMentor")}
                        </td>
                        <td className={cellClass}>{row.organizationName}</td>
                        <td className={`${cellClass} text-[#676e78]`}>
                          {row.topic ?? t("noTopic")}
                        </td>
                        <td className={cellClass}>
                          <MeetingType row={row} />
                        </td>
                        <td className={cellClass}>
                          <StatusBadge status={row.status} />
                        </td>
                        <td className={`${cellClass} text-right`}>
                          <button
                            type="button"
                            onClick={() => list.open(row.id)}
                            aria-label={t("openLabel", {
                              team: row.organizationName,
                              date,
                            })}
                            className="text-[12.5px] font-medium text-[#1583d6] hover:underline"
                          >
                            {t("open")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </ScrollTable>
          <ListPagination
            page={list.page}
            totalPages={list.totalPages}
            onPageChange={list.setPage}
            label={t("pager")}
          />
        </div>
      )}

      {list.selectedId ? (
        <MeetingDetailDialog
          detail={list.detail}
          isLoading={list.detailLoading}
          error={list.detailError}
          onClose={list.close}
        />
      ) : null}
    </div>
  );
}
