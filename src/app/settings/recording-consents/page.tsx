import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { GivenRecordingConsentsView } from "@/components/recording-consent/given-recording-consents-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: t("recordingConsents") };
}

/** RECORDING_CONSENTS_PATH: linked from the account settings once the person has agreed to a recording. */
export default function RecordingConsentsPage() {
  return <GivenRecordingConsentsView />;
}
