"use client";

import { RecordingConsentDialog } from "@/components/recording-consent/recording-consent-dialog";
import { useRecordingConsentPrompt } from "@/hooks/use-recording-consent";

/** Rendered once in the root layout: asks on whatever page the person is, on a phone too, and before they join. */
export function RecordingConsentHost() {
  const prompt = useRecordingConsentPrompt();
  if (!prompt.subject) return null;
  return (
    <RecordingConsentDialog
      key={prompt.subject.meetingId}
      subject={prompt.subject}
      joinHref={prompt.joinHref}
      onAnswered={prompt.finish}
      onClose={prompt.putOff}
    />
  );
}
