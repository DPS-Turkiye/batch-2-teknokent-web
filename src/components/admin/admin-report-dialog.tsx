// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";

import { OutlineButton, SolidButton } from "@/components/admin/admin-ui";
import { ModalDialog } from "@/components/common/modal-dialog";
import { useAdminReportForm } from "@/hooks/use-admin-reports";
import type { AdminProgram } from "@/interfaces/admin-overview";
import { ADMIN_REPORT_NOTE_MAX } from "@/lib/admin-report";

const LABEL = "block text-[12.5px] font-medium text-[#676e78]";
const FIELD =
  "mt-1.5 w-full rounded-2xl border border-[#e9ecef] bg-white px-4 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]";

/** What an official report covers: its programs, days, a note, and whether scores and comments go in. */
export function AdminReportDialog({
  programs,
  onClose,
}: {
  programs: readonly AdminProgram[];
  onClose: () => void;
}) {
  const t = useTranslations("adminReports");
  const report = useAdminReportForm(programs, onClose);
  const { form, update } = report;
  const headingId = useId();

  return (
    <ModalDialog
      labelledBy={headingId}
      onClose={report.close}
      panelClassName="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[28px] bg-white p-6 shadow-[0_16px_48px_rgba(33,38,43,0.14)] outline-none"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          report.save();
        }}
      >
        <h2 id={headingId} className="text-[18px] font-semibold text-[#22262b]">
          {t("make")}
        </h2>

        <fieldset className="mt-5">
          <legend className={LABEL}>{t("programs")}</legend>
          <div className="mt-1.5 max-h-48 overflow-y-auto rounded-2xl border border-[#e9ecef] px-4 py-2">
            {programs.map((program) => (
              <label
                key={program.id}
                className="flex items-center gap-2.5 py-1.5 text-[13.5px] text-[#22262b]"
              >
                <input
                  type="checkbox"
                  checked={form.programIds.includes(program.id)}
                  onChange={() => report.toggleProgram(program.id)}
                />
                {program.name}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={LABEL}>
            {t("from")}
            <input
              type="date"
              value={report.from}
              max={form.to || undefined}
              onChange={(event) => update("from", event.target.value)}
              className={`${FIELD} h-11`}
            />
          </label>
          <label className={LABEL}>
            {t("to")}
            <input
              type="date"
              value={form.to}
              min={report.from || undefined}
              onChange={(event) => update("to", event.target.value)}
              className={`${FIELD} h-11`}
            />
          </label>
        </div>
        <p className="mt-1.5 text-[12px] text-[#858c96]">{t("datesHint")}</p>

        <label className={`${LABEL} mt-4`}>
          {t("note")}
          <textarea
            value={form.note}
            maxLength={ADMIN_REPORT_NOTE_MAX}
            rows={3}
            onChange={(event) => update("note", event.target.value)}
            className={`${FIELD} py-3`}
          />
        </label>

        <div className="mt-4 space-y-2">
          <Switch
            label={t("scores")}
            hint={t("scoresHint")}
            checked={form.includeScores}
            onChange={(value) => update("includeScores", value)}
          />
          <Switch
            label={t("comments")}
            hint={t("commentsHint")}
            checked={form.includeComments}
            onChange={(value) => update("includeComments", value)}
          />
        </div>

        {/* Always there, so a screen reader hears its text change. */}
        <p role="status" className="mt-4 text-[12.5px] text-[#676e78]">
          {report.problem ? t(`problem.${report.problem}`) : null}
        </p>
        {report.saveError ? (
          <p role="alert" className="mt-4 text-[12.5px] text-[#d9464b]">
            {report.saveError}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <OutlineButton onClick={report.close} disabled={report.isSaving}>
            {t("cancel")}
          </OutlineButton>
          <SolidButton
            type="submit"
            disabled={Boolean(report.problem) || report.isSaving}
          >
            {report.isSaving ? t("making") : t("create")}
          </SolidButton>
        </div>
      </form>
    </ModalDialog>
  );
}

function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2.5 text-[13.5px] text-[#22262b]">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1"
      />
      <span>
        {label}
        <span className="block text-[12px] text-[#858c96]">{hint}</span>
      </span>
    </label>
  );
}
