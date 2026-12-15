// TEST UI: placeholder until the design team's screen; replace when it arrives.
"use client";

import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";

import {
  AdminOverlay,
  EmptyNote,
  OutlineButton,
  PageHeading,
  Panel,
  QueryNotice,
  SolidButton,
  StatusChip,
} from "@/components/admin/admin-ui";
import {
  InstitutionDialog,
  InstitutionLogo,
} from "@/components/admin/institution-dialog";
import {
  useAdminInstitutions,
  useDeleteInstitution,
} from "@/hooks/use-admin-institutions";
import type { AdminInstitution } from "@/interfaces/program-institution";
import {
  InstitutionDeleteBlock,
  institutionDeleteBlock,
  institutionLogoUrl,
} from "@/lib/program-institution";

const DIALOG =
  "w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_16px_48px_rgba(33,38,43,0.14)]";

export function InstitutionsView() {
  const t = useTranslations("adminInstitutions");
  const page = useAdminInstitutions();

  return (
    <div className="space-y-6">
      <PageHeading
        title={t("title")}
        subtitle={t("subtitle")}
        actions={<SolidButton onClick={page.openAdd}>{t("add")}</SolidButton>}
      />
      <QueryNotice isLoading={page.isLoading} error={page.error} />
      {!page.isLoading && !page.error ? (
        <Panel>
          {page.institutions.length === 0 ? (
            <EmptyNote>{t("empty")}</EmptyNote>
          ) : (
            <ul className="divide-y divide-[#f1f3f5]">
              {page.institutions.map((institution) => (
                <InstitutionRow
                  key={institution.id}
                  institution={institution}
                  onEdit={() => page.openEdit(institution)}
                  onDelete={() => page.askDelete(institution)}
                />
              ))}
            </ul>
          )}
        </Panel>
      ) : null}
      {page.form ? (
        <InstitutionDialog
          // A fresh form per institution, so one's draft never shows on another's.
          key={page.form.institution?.id ?? "new"}
          institution={page.form.institution}
          onClose={page.closeForm}
        />
      ) : null}
      {page.deleting ? (
        <DeleteInstitutionDialog
          institution={page.deleting}
          onClose={page.closeDelete}
        />
      ) : null}
    </div>
  );
}

function InstitutionRow({
  institution,
  onEdit,
  onDelete,
}: {
  institution: AdminInstitution;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("adminInstitutions");
  const block = institutionDeleteBlock(institution);
  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4">
      <InstitutionLogo
        name={institution.name}
        url={institutionLogoUrl(institution.logoPath)}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-[#22262b]">
          <span className="truncate">{institution.name}</span>
          {institution.isDefault ? (
            <StatusChip tone="blue">{t("default")}</StatusChip>
          ) : null}
        </p>
        <p className="mt-0.5 text-[12.5px] text-[#858c96]">
          {t(`kind.${institution.kind}`)} ·{" "}
          {t("programCount", { count: institution.programCount })}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <OutlineButton onClick={onEdit}>{t("edit")}</OutlineButton>
        {block ? (
          <span className="max-w-[240px] text-[12px] text-[#858c96]">
            {block === InstitutionDeleteBlock.Default
              ? t("deleteBlockedDefault")
              : t("deleteBlockedPrograms")}
          </span>
        ) : (
          <OutlineButton onClick={onDelete}>{t("delete")}</OutlineButton>
        )}
      </div>
    </li>
  );
}

function DeleteInstitutionDialog({
  institution,
  onClose,
}: {
  institution: AdminInstitution;
  onClose: () => void;
}) {
  const t = useTranslations("adminInstitutions");
  const removal = useDeleteInstitution(onClose);
  return createPortal(
    <AdminOverlay
      label={t("deleteTitle")}
      describedBy="delete-institution-body"
      onClose={onClose}
    >
      <form
        className={DIALOG}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          removal.confirm(institution);
        }}
      >
        <h2 className="text-[18px] font-semibold text-[#22262b]">
          {t("deleteTitle")}
        </h2>
        <p
          id="delete-institution-body"
          className="mt-2 text-[13.5px] leading-[1.5] text-[#676e78]"
        >
          {t("deleteBody", { name: institution.name })}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <OutlineButton onClick={onClose} autoFocus>
            {t("cancel")}
          </OutlineButton>
          <SolidButton type="submit" disabled={removal.pending}>
            {removal.pending ? t("deleting") : t("delete")}
          </SolidButton>
        </div>
      </form>
    </AdminOverlay>,
    document.body,
  );
}
