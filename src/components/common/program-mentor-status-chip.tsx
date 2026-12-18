import type { ReactNode } from "react";

import { ProgramMentorStatus } from "@/interfaces/program";

const STATUS_TONE: Record<ProgramMentorStatus, string> = {
  [ProgramMentorStatus.Pending]:
    "bg-[var(--ms-accent-soft,#fdebdd)] text-[var(--ms-accent-strong,#c85816)]",
  [ProgramMentorStatus.Accepted]: "bg-[#e3f4ea] text-[#1f7a45]",
  [ProgramMentorStatus.Rejected]: "bg-[#f1f2f4] text-[#676e78]",
};

/** A program coordinator's decision on a mentor, coloured by that decision. */
export function ProgramMentorStatusChip({
  status,
  children,
}: {
  status: ProgramMentorStatus;
  children: ReactNode;
}) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_TONE[status]}`}
    >
      {children}
    </span>
  );
}
