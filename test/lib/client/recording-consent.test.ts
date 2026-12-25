import { beforeEach, describe, vi } from "vitest";

import { RecordingConsentKind } from "@/interfaces/recording-consent";
import { backendHttp } from "@/lib/client/backend-http";
import {
  answerRecordingConsent,
  getGivenRecordingConsents,
  getOpenRecordingConsents,
  getRecordingConsent,
} from "@/lib/client/recording-consent";
import { RECORDING_CONSENT_TEXT_VERSION } from "@/lib/recording-consent";
import { itSendsEachClientCall } from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

describe("recording consent client", () => {
  beforeEach(() => vi.clearAllMocks());

  itSendsEachClientCall(
    [
      {
        title: "reads the open questions",
        call: getOpenRecordingConsents,
        method: "get",
        args: ["/api/recording-consents/open"],
      },
      {
        title: "reads the given consents",
        call: getGivenRecordingConsents,
        method: "get",
        args: ["/api/recording-consents"],
      },
      {
        title: "reads one meeting's consent",
        call: () => getRecordingConsent("m/1"),
        method: "get",
        args: ["/api/meetings/m%2F1/recording-consent"],
      },
      {
        title: "answers with the version of the text that was shown",
        call: () =>
          answerRecordingConsent("m/1", {
            answer: RecordingConsentKind.Accepted,
            guestsExpected: true,
            noticeRead: true,
          }),
        method: "post",
        args: [
          "/api/meetings/m%2F1/recording-consent",
          {
            answer: RecordingConsentKind.Accepted,
            textVersion: RECORDING_CONSENT_TEXT_VERSION,
            guestsExpected: true,
            noticeRead: true,
          },
        ],
      },
    ],
    backendHttp,
  );
});
