"use client";

import { useState } from "react";

import {
  emptyPreferredSlot,
  isTooSoonSlot,
  isValidPreferredSlot,
  MAX_PROPOSED_SLOT_COUNT,
  proposedSlotsIssue,
  type PreferredSlot,
} from "@/lib/mentor-availability-days";

/** The mentor's own proposed times in the request review, with the reason they cannot be sent yet. */
export function useProposedSlots() {
  const [slots, setSlots] = useState<PreferredSlot[]>([emptyPreferredSlot()]);
  const issue = proposedSlotsIssue(slots);

  return {
    rows: slots.map((slot) => ({ slot, tooSoon: isTooSoonSlot(slot) })),
    issue,
    canPropose: issue === null,
    canAdd: slots.length < MAX_PROPOSED_SLOT_COUNT,
    validSlots: () => slots.filter(isValidPreferredSlot),
    update: (index: number, patch: Partial<PreferredSlot>) =>
      setSlots((current) =>
        current.map((slot, slotIndex) =>
          slotIndex === index ? { ...slot, ...patch } : slot,
        ),
      ),
    add: () =>
      setSlots((current) =>
        current.length < MAX_PROPOSED_SLOT_COUNT
          ? [...current, emptyPreferredSlot()]
          : current,
      ),
  };
}
