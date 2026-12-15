// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { createPortal } from "react-dom";

import {
  AdminOverlay,
  OutlineButton,
  SolidButton,
} from "@/components/admin/admin-ui";
import { useInstitutionForm } from "@/hooks/use-admin-institutions";
import type { AdminInstitution } from "@/interfaces/program-institution";
import {
  INSTITUTION_KINDS,
  INSTITUTION_NAME_MAX,
} from "@/lib/program-institution";
import { initials } from "@/lib/utils";

const FIELD =
  "mt-1.5 h-11 w-full rounded-2xl border border-[#e9ecef] bg-white px-4 text-[13.5px] text-[#22262b] outline-none focus:border-[#22262b]";
const DIALOG =
  "w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_16px_48px_rgba(33,38,43,0.14)]";

export function InstitutionLogo({
  name,
  url,
}: {
  name: string;
  url: string | null;
}) {
  const t = useTranslations("adminInstitutions");
  if (!url) {
    return (
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#f4f5f7] text-[13px] font-semibold text-[#676e78]"
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <Image
      src={url}
      alt={t("logoAlt", { name })}
      width={44}
      height={44}
      // The backend serves it on its own address, outside Next's image optimizer.
      unoptimized
      className="size-11 shrink-0 rounded-2xl border border-[#e9ecef] bg-white object-contain p-1"
    />
  );
}

/** Add or edit an institution: name and kind, then its logo once it is saved. */
export function InstitutionDialog({
  institution,
  onClose,
  onCreated,
}: {
  institution: AdminInstitution | null;
  onClose: () => void;
  /** A new institution was saved; the dialog stays open for its logo. */
  onCreated?: (institution: AdminInstitution) => void;
}) {
  const t = useTranslations("adminInstitutions");
  const form = useInstitutionForm(institution, onClose, onCreated);
  const title = form.isNew ? t("addTitle") : t("editTitle");
  const saved = form.institution;

  return createPortal(
    <AdminOverlay label={title} onClose={onClose}>
      <div className={DIALOG} onClick={(event) => event.stopPropagation()}>
        <form
          aria-label={title}
          onSubmit={(event) => {
            event.preventDefault();
            if (form.canSave) form.save();
          }}
        >
          <h2 className="text-[18px] font-semibold text-[#22262b]">{title}</h2>
          <label className="mt-5 block text-[12.5px] font-medium text-[#676e78]">
            {t("name")}
            <input
              value={form.name}
              maxLength={INSTITUTION_NAME_MAX}
              onChange={(event) => form.setName(event.target.value)}
              className={FIELD}
            />
          </label>
          <label className="mt-4 block text-[12.5px] font-medium text-[#676e78]">
            {t("kindLabel")}
            <select
              value={form.kind}
              onChange={(event) => form.pickKind(event.target.value)}
              className={FIELD}
            >
              {INSTITUTION_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(`kind.${kind}`)}
                </option>
              ))}
            </select>
          </label>
          <div className="mt-5 flex justify-end">
            <SolidButton type="submit" disabled={!form.canSave}>
              {form.saving ? t("saving") : t("save")}
            </SolidButton>
          </div>
        </form>

        {saved ? (
          <section
            aria-label={t("logo")}
            className="mt-5 border-t border-[#f1f3f5] pt-5"
          >
            <p className="text-[12.5px] font-medium text-[#676e78]">
              {t("logo")}
            </p>
            <p className="mt-1 text-[12px] text-[#858c96]">{t("logoNote")}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <InstitutionLogo name={saved.name} url={form.logoUrl} />
              <label
                className={`inline-flex h-9 cursor-pointer items-center rounded-full border border-[#e9ecef] bg-white px-3.5 text-[12.5px] font-medium text-[#22262b] focus-within:ring-2 focus-within:ring-[#22262b] ${
                  form.logoBusy ? "cursor-default opacity-50" : ""
                }`}
              >
                {form.logoUrl ? t("replaceLogo") : t("uploadLogo")}
                {/* aria-disabled, not disabled: a disabled input would drop the keyboard focus mid-upload. */}
                <input
                  type="file"
                  accept={form.logoCheck.accept}
                  aria-disabled={form.logoBusy}
                  aria-describedby={[
                    form.logoCheck.hintId,
                    form.logoCheck.errorDescribedBy,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  className="sr-only"
                  onChange={(event) => {
                    form.pickLogo(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              {form.logoUrl ? (
                <OutlineButton
                  onClick={form.removeLogo}
                  disabled={form.logoBusy}
                >
                  {t("removeLogo")}
                </OutlineButton>
              ) : null}
            </div>
            <p
              id={form.logoCheck.hintId}
              className="mt-2 text-[12px] text-[#858c96]"
            >
              {form.logoCheck.hint}
            </p>
            {form.logoBusy ? (
              <p role="status" className="mt-1 text-[12px] text-[#676e78]">
                {t("logoUploading")}
              </p>
            ) : null}
            {form.logoCheck.error ? (
              <p
                id={form.logoCheck.errorId}
                role="alert"
                className="mt-1 text-[12px] text-[#d9464b]"
              >
                {form.logoCheck.error}
              </p>
            ) : null}
          </section>
        ) : null}

        <div className="mt-5 flex justify-end">
          <OutlineButton onClick={onClose}>{t("close")}</OutlineButton>
        </div>
      </div>
    </AdminOverlay>,
    document.body,
  );
}
