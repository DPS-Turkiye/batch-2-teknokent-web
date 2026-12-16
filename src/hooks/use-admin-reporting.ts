"use client";

import { useState } from "react";

import { useInstitutionFilter } from "@/hooks/use-admin-institutions";
import { useProgramMeetingRatings } from "@/hooks/use-program-report";
import type { AdminOverview } from "@/interfaces/admin-overview";
import {
  pairsIn,
  programsOfType,
  ratingsFromDay,
  reportProgram,
  weekStarts,
} from "@/lib/admin-reporting";
import {
  institutionNameOf,
  programsOfInstitution,
} from "@/lib/program-institution";
import { ALL_PROGRAM_TYPES, type ProgramTypeFilter } from "@/lib/program-types";
import { ReportRange, ReportTab } from "@/types/admin-reporting";

/**
 * Raporlama's choices (institution, type, program, range, tab, selected pair) and what they put on screen. A
 * coordinator's Program raporu (`admin` false) has no institution filter.
 */
export function useAdminReporting(data: AdminOverview, admin = true) {
  const institutionFilter = useInstitutionFilter(admin);
  const [type, setType] = useState<ProgramTypeFilter>(ALL_PROGRAM_TYPES);
  const [programId, setProgramId] = useState<string | null>(null);
  const [range, setRange] = useState(ReportRange.EightWeeks);
  const [tab, setTab] = useState(ReportTab.Program);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const programs = programsOfInstitution(
    programsOfType(data.programs, type),
    institutionFilter.institutionId,
  );
  const program = reportProgram(programs, programId);
  const weeks = weekStarts(range, program?.createdAt);
  const pairs = program ? pairsIn(data, program) : [];
  const selected = pairs.find((pair) => pair.id === selectedId) ?? null;
  const ratingsFrom = ratingsFromDay(range, weeks);
  const ratingsQuery = useProgramMeetingRatings(
    program?.id ?? null,
    ratingsFrom,
  );

  return {
    institutionFilter,
    /** A new institution starts over with its default program and no pair selected. */
    chooseInstitution: (value: string) => {
      institutionFilter.choose(value);
      setProgramId(null);
      setSelectedId(null);
    },
    /** For the export; empty on a coordinator's report, which reads no institution list. */
    institutionName: institutionNameOf(
      institutionFilter.institutions,
      program?.institutionId,
    ),
    type,
    /** A new type starts over with its default program and no pair selected. */
    chooseType: (value: ProgramTypeFilter) => {
      setType(value);
      setProgramId(null);
      setSelectedId(null);
    },
    programs,
    program,
    chooseProgram: (id: string) => {
      setProgramId(id);
      setSelectedId(null);
    },
    range,
    setRange,
    tab,
    setTab,
    weeks,
    pairs,
    selected,
    selectPair: setSelectedId,
    ratingsFrom,
    ratingsQuery,
  };
}
