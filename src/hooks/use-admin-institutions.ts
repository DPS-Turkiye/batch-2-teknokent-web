"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { ADMIN_OVERVIEW_QUERY_KEY } from "@/hooks/use-admin-overview";
import {
  COORDINATOR_PROGRAM_QUERY_PREFIX,
  coordinatorProgramQueryKey,
} from "@/hooks/use-coordinator-program";
import { useUploadCheck } from "@/hooks/use-upload-check";
import {
  InstitutionKind,
  type AdminInstitution,
  type InstitutionInput,
  type ProgramInstitution,
} from "@/interfaces/program-institution";
import { ToastTone } from "@/interfaces/toast";
import {
  createInstitution,
  deleteInstitution,
  getInstitutions,
  moveProgramToInstitution,
  removeInstitutionLogo,
  updateInstitution,
  uploadInstitutionLogo,
} from "@/lib/client/program-institutions";
import { isEnumValue } from "@/lib/enum";
import {
  ALL_INSTITUTIONS,
  chosenInstitution,
  institutionInput,
  institutionLogoUrl,
} from "@/lib/program-institution";
import { INSTITUTION_LOGO_RULE } from "@/lib/upload-rules";
import { errorMessage } from "@/lib/utils";
import { useToast } from "@/stores/toast-store";

export const ADMIN_INSTITUTIONS_QUERY_KEY = ["admin-institutions"] as const;

/** Every institution, for the Kurumlar page, the program wizard and the admin's filters. Admins only. */
export function useInstitutionList(enabled = true) {
  return useQuery({
    queryKey: ADMIN_INSTITUTIONS_QUERY_KEY,
    queryFn: getInstitutions,
    enabled,
  });
}

/**
 * The admin's "Kurum" filter, which narrows the program choice. Shown only once there is more than one institution,
 * so a deployment with ODTÜ Teknokent alone sees no change. Off (`enabled` false) on a coordinator's screen.
 */
export function useInstitutionFilter(enabled = true) {
  const query = useInstitutionList(enabled);
  const institutions = enabled ? (query.data ?? []) : [];
  const shown = institutions.length > 1;
  const [chosen, setChosen] = useState(ALL_INSTITUTIONS);
  // One deleted meanwhile no longer narrows anything: the screen falls back to every institution.
  const listed = institutions.some((institution) => institution.id === chosen);
  return {
    institutions,
    shown,
    institutionId: shown && listed ? chosen : ALL_INSTITUTIONS,
    /** The select's value; anything that is not "all" or a listed institution is ignored. */
    choose: (value: string) => {
      if (
        value === ALL_INSTITUTIONS ||
        institutions.some((institution) => institution.id === value)
      ) {
        setChosen(value);
      }
    },
  };
}

/** The Kurumlar page: the list, and which dialog is open over it. */
export function useAdminInstitutions() {
  const query = useInstitutionList();
  // `institution: null` is the "Kurum ekle" form; an institution is its "Düzenle" form.
  const [form, setForm] = useState<{
    institution: AdminInstitution | null;
  } | null>(null);
  const [deleting, setDeleting] = useState<AdminInstitution | null>(null);

  return {
    institutions: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    form,
    openAdd: () => setForm({ institution: null }),
    openEdit: (institution: AdminInstitution) => setForm({ institution }),
    closeForm: () => setForm(null),
    deleting,
    askDelete: setDeleting,
    closeDelete: () => setDeleting(null),
  };
}

/**
 * "Kurum ekle" / "Kurumu düzenle": name and kind, then the logo. A new institution stays open after it is saved, so
 * its logo can be added straight away.
 */
export function useInstitutionForm(
  initial: AdminInstitution | null,
  onClose: () => void,
  onCreated?: (institution: AdminInstitution) => void,
) {
  const t = useTranslations("adminInstitutions");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [institution, setInstitution] = useState(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? InstitutionKind.Technopark);
  const logoCheck = useUploadCheck(INSTITUTION_LOGO_RULE);
  const input = institutionInput(name, kind);

  const refresh = () => {
    void queryClient.invalidateQueries({
      queryKey: ADMIN_INSTITUTIONS_QUERY_KEY,
    });
    // Program pages carry the institution's name and logo.
    void queryClient.invalidateQueries({
      queryKey: [COORDINATOR_PROGRAM_QUERY_PREFIX],
    });
  };
  const failed = (fallback: string) => (error: Error) =>
    showToast({
      message: errorMessage(error, fallback),
      tone: ToastTone.Error,
    });

  const save = useMutation({
    mutationFn: (values: InstitutionInput) =>
      institution
        ? updateInstitution(institution.id, values)
        : createInstitution(values),
    onSuccess: (saved) => {
      refresh();
      if (institution) {
        showToast({
          message: t("updated", { name: saved.name }),
          tone: ToastTone.Success,
        });
        onClose();
        return;
      }
      // Listed at once, so a wizard that picks it can name it before the list is read again.
      queryClient.setQueryData<AdminInstitution[]>(
        ADMIN_INSTITUTIONS_QUERY_KEY,
        (list) => (list ? [...list, saved] : list),
      );
      setInstitution(saved);
      onCreated?.(saved);
      showToast({
        message: t("created", { name: saved.name }),
        tone: ToastTone.Success,
      });
    },
    onError: failed(t("saveFailed")),
  });

  const uploadLogo = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      uploadInstitutionLogo(id, file),
    onSuccess: (saved) => {
      setInstitution(saved);
      logoCheck.clear();
      refresh();
      showToast({ message: t("logoSaved"), tone: ToastTone.Success });
    },
    onError: failed(t("logoFailed")),
  });

  const removeLogo = useMutation({
    mutationFn: (id: string) => removeInstitutionLogo(id),
    onSuccess: (saved) => {
      setInstitution(saved);
      logoCheck.clear();
      refresh();
      showToast({ message: t("logoRemoved"), tone: ToastTone.Success });
    },
    onError: failed(t("logoFailed")),
  });

  const logoBusy = uploadLogo.isPending || removeLogo.isPending;

  return {
    /** Not saved yet; once a new institution is saved, the form edits it. */
    isNew: institution === null,
    /** Saved at least once, so the logo can be set. */
    institution,
    name,
    setName,
    kind,
    /** The select's value; anything that is not a kind is ignored. */
    pickKind: (value: string) => {
      if (isEnumValue(InstitutionKind, value)) setKind(value);
    },
    canSave: input !== null && !save.isPending,
    saving: save.isPending,
    save: () => {
      if (input && !save.isPending) save.mutate(input);
    },
    logoUrl: institutionLogoUrl(institution?.logoPath ?? null),
    logoCheck,
    logoBusy,
    pickLogo: (file: File | undefined) => {
      if (!file || !logoCheck.take(file) || !institution || logoBusy) return;
      uploadLogo.mutate({ id: institution.id, file });
    },
    removeLogo: () => {
      if (institution && !logoBusy) removeLogo.mutate(institution.id);
    },
  };
}

/** Sil, after the confirm: refused by the backend for ODTÜ Teknokent and for an institution with programs. */
export function useDeleteInstitution(onDone: () => void) {
  const t = useTranslations("adminInstitutions");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const mutation = useMutation({
    mutationFn: (institution: AdminInstitution) =>
      deleteInstitution(institution.id),
    onSuccess: (_, institution) => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTITUTIONS_QUERY_KEY,
      });
      showToast({
        message: t("deleted", { name: institution.name }),
        tone: ToastTone.Success,
      });
      onDone();
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("deleteFailed")),
        tone: ToastTone.Error,
      }),
  });
  return {
    confirm: (institution: AdminInstitution) => {
      if (!mutation.isPending) mutation.mutate(institution);
    },
    pending: mutation.isPending,
  };
}

/** The admin's "Kurum" row in a program's settings: pick another institution and move the program there. */
export function useMoveProgramInstitution(
  programId: string,
  current: ProgramInstitution | null,
) {
  const t = useTranslations("adminInstitutions");
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const list = useInstitutionList();
  const institutions = list.data ?? [];
  // An older backend sends no institution: the program is then ODTÜ Teknokent's.
  const currentId = current?.id ?? chosenInstitution(institutions, null)?.id;
  const [picked, setPicked] = useState<string | null>(null);
  // The pick stays shown until the program, read again after a move, names it as its own.
  const value = picked ?? currentId ?? "";
  const mutation = useMutation({
    mutationFn: (institutionId: string) =>
      moveProgramToInstitution(programId, institutionId),
    onSuccess: (moved) => {
      void queryClient.invalidateQueries({
        queryKey: coordinatorProgramQueryKey(programId),
      });
      void queryClient.invalidateQueries({
        queryKey: ADMIN_OVERVIEW_QUERY_KEY,
      });
      void queryClient.invalidateQueries({
        queryKey: ADMIN_INSTITUTIONS_QUERY_KEY,
      });
      showToast({
        message: t("moved", { name: moved.name }),
        tone: ToastTone.Success,
      });
    },
    onError: (error) =>
      showToast({
        message: errorMessage(error, t("moveFailed")),
        tone: ToastTone.Error,
      }),
  });
  // Done once the move went through, until another institution is picked.
  const moved = mutation.isSuccess && mutation.variables === value;
  const canMove =
    value !== "" && value !== currentId && !mutation.isPending && !moved;
  return {
    institutions,
    isLoading: list.isLoading,
    error: list.error,
    value,
    /** The select's value; anything that is not a listed institution is ignored. */
    choose: (id: string) => {
      if (institutions.some((institution) => institution.id === id)) {
        setPicked(id);
        mutation.reset();
      }
    },
    canMove,
    moving: mutation.isPending,
    move: () => {
      if (canMove) mutation.mutate(value);
    },
  };
}
