import { create } from "zustand";

import type { ConsentSubject } from "@/lib/recording-consent";

type AskedConsent = {
  subject: ConsentSubject;
  /** Set when the person pressed Join; the dialog then leads on to the meeting, whatever they answer. */
  joinHref: string | null;
};

type RecordingConsentStore = {
  asked: AskedConsent | null;
  // Never replaced, so the selected function stays the same reference across renders.
  actions: {
    ask: (subject: ConsentSubject, joinHref?: string) => void;
    close: () => void;
  };
};

export const useRecordingConsentStore = create<RecordingConsentStore>()(
  (set) => ({
    asked: null,
    actions: {
      ask: (subject, joinHref) =>
        set({ asked: { subject, joinHref: joinHref ?? null } }),
      close: () => set({ asked: null }),
    },
  }),
);

/** Opens the consent dialog that the root layout renders. */
export function useAskRecordingConsent() {
  return useRecordingConsentStore((state) => state.actions.ask);
}
