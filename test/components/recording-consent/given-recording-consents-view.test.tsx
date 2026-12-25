import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GivenRecordingConsentsView } from "@/components/recording-consent/given-recording-consents-view";
import { RecordingConsentKind } from "@/interfaces/recording-consent";
import {
  answerRecordingConsent,
  getGivenRecordingConsents,
} from "@/lib/client/recording-consent";
import {
  consentMeeting,
  recordingConsent,
} from "@test/fixtures/recording-consent";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => appSession(),
}));
vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/lib/client/recording-consent", () => ({
  answerRecordingConsent: vi.fn(),
  getGivenRecordingConsents: vi.fn(),
  getOpenRecordingConsents: vi.fn(),
  getRecordingConsent: vi.fn(),
}));

const EMPTY = "Geçerli bir onayın yok.";

function renderView() {
  renderWithQueryClient(
    <InLocale locale="tr">
      <GivenRecordingConsentsView />
    </InLocale>,
  );
}

describe("GivenRecordingConsentsView", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists the yeses and drops one once it is taken back", async () => {
    vi.mocked(getGivenRecordingConsents)
      .mockResolvedValueOnce([
        consentMeeting({ myAnswer: RecordingConsentKind.Accepted }),
      ])
      .mockResolvedValue([]);
    vi.mocked(answerRecordingConsent).mockResolvedValue(recordingConsent());
    renderView();

    expect(await screen.findByText(/Ada Robotik/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Onayımı geri al" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Evet, geri al" }),
    );

    expect(await screen.findByText(EMPTY)).toBeInTheDocument();
  });

  it("says so when the list could not be read, rather than that there is none", async () => {
    vi.mocked(getGivenRecordingConsents).mockRejectedValue(new Error("x"));
    renderView();

    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
  });
});
