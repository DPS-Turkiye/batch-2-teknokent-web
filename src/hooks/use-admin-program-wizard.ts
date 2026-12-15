"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useInstitutionList } from "@/hooks/use-admin-institutions";
import { ADMIN_OVERVIEW_QUERY_KEY } from "@/hooks/use-admin-overview";
import {
  COORDINATOR_INVITE_CHECK_QUERY_KEY,
  COORDINATOR_SEARCH_QUERY_KEY,
} from "@/hooks/use-coordinator-picker";
import { coordinatorProgramQueryKey } from "@/hooks/use-coordinator-program";
import { useEdition } from "@/hooks/use-edition";
import type { ProgramType } from "@/interfaces/program";
import type { AdminInstitution } from "@/interfaces/program-institution";
import { ToastTone } from "@/interfaces/toast";
import {
  createProgramInput,
  emptyWizardDraft,
  stepProblem,
  WIZARD_STEPS,
  WizardStep,
  type ProgramWizardDraft,
  type WizardProblem,
} from "@/lib/admin-program-wizard";
import { createCoordinatorProgram } from "@/lib/client/coordinator-programs";
import type { CoordinatorChoice } from "@/lib/coordinator-picker";
import { programTypesOf } from "@/lib/edition-screens";
import { chosenInstitution } from "@/lib/program-institution";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

/**
 * The admin's "Yeni Program Oluştur": institution, type, details, coordinators, summary; saved as a draft at the end.
 * ODTÜ Teknokent is chosen until another institution is picked or added here. Only the
 * deployment's own program types are offered; the backend refuses the others. Coordinators are picked by email search
 * or invited by email; invited people get their account when the program is saved.
 */
export function useAdminProgramWizard() {
  const t = useTranslations("adminProgramWizard");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const programTypes = programTypesOf(useEdition());
  const [step, setStep] = useState(WizardStep.Institution);
  const [draft, setDraft] = useState<ProgramWizardDraft>(() =>
    emptyWizardDraft(programTypes),
  );
  const [problem, setProblem] = useState<WizardProblem | null>(null);
  const [addingInstitution, setAddingInstitution] = useState(false);
  // Kept here too, so the wizard can name an institution it just added before the list is read again.
  const [addedInstitution, setAddedInstitution] =
    useState<AdminInstitution | null>(null);
  const institutions = useInstitutionList();
  const institutionChoices = [
    ...(institutions.data ?? []),
    ...(addedInstitution &&
    !institutions.data?.some((item) => item.id === addedInstitution.id)
      ? [addedInstitution]
      : []),
  ];
  // A pick that is no longer listed (deleted meanwhile) falls back to the default, on screen and in the payload.
  const institution = chosenInstitution(
    institutionChoices,
    draft.institutionId,
  );
  const stepIndex = WIZARD_STEPS.indexOf(step);

  const create = useMutation({
    mutationFn: (type: ProgramType) =>
      createCoordinatorProgram(
        createProgramInput(
          {
            ...draft,
            institutionId:
              institution && !institution.isDefault ? institution.id : null,
          },
          type,
        ),
      ),
    onSuccess: (detail) => {
      queryClient.setQueryData(
        coordinatorProgramQueryKey(detail.program.id),
        detail,
      );
      void queryClient.invalidateQueries({
        queryKey: ADMIN_OVERVIEW_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: COORDINATOR_SEARCH_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: COORDINATOR_INVITE_CHECK_QUERY_KEY,
      });
      showToast({
        message: t("created", { name: detail.program.name }),
        tone: ToastTone.Success,
      });
      router.push(`/admin/programs/${encodeURIComponent(detail.program.id)}`);
    },
  });

  const update = (patch: Partial<ProgramWizardDraft>) => {
    setProblem(null);
    create.reset();
    setDraft((current) => ({ ...current, ...patch }));
  };

  return {
    step,
    stepIndex,
    last: stepIndex === WIZARD_STEPS.length - 1,
    programTypes,
    draft,
    update,
    institutions: institutionChoices,
    institutionsLoading: institutions.isLoading,
    institutionsError: institutions.error,
    institution,
    chooseInstitution: (institutionId: string) => update({ institutionId }),
    addingInstitution,
    openAddInstitution: () => setAddingInstitution(true),
    closeAddInstitution: () => setAddingInstitution(false),
    /** A new institution from the wizard's own "Yeni kurum ekle" becomes the program's. */
    institutionAdded: (added: AdminInstitution) => {
      setAddedInstitution(added);
      update({ institutionId: added.id });
    },
    setCoordinators: (coordinators: CoordinatorChoice[]) =>
      update({ coordinators }),
    error: problem
      ? t(`problems.${problem}`)
      : create.error
        ? errorMessage(create.error, t("createFailed"))
        : null,
    next: () => {
      const found = stepProblem(step, draft);
      setProblem(found);
      const next = WIZARD_STEPS[stepIndex + 1];
      if (!found && next) setStep(next);
    },
    back: () => {
      setProblem(null);
      create.reset();
      const previous = WIZARD_STEPS[stepIndex - 1];
      if (stepIndex > 0 && previous) setStep(previous);
    },
    submit: () => {
      if (draft.type && (create.isIdle || create.isError))
        create.mutate(draft.type);
    },
    creating: create.isPending || create.isSuccess,
  };
}
