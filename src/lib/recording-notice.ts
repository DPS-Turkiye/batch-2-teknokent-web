/** The public privacy notice about the meeting assistant, for people with and without an account. */
export const RECORDING_NOTICE_PATH = "/recording-notice";

/** The sections of the notice, in the order the page shows them; the texts are the `recordingNotice` messages. */
export const RECORDING_NOTICE_SECTIONS = [
  "controller",
  "data",
  "purpose",
  "transfer",
  "access",
  "retention",
  "rights",
] as const;
