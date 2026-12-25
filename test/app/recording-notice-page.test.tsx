import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import RecordingNoticePage, {
  generateMetadata,
} from "@/app/recording-notice/page";
import { RECORDING_CONSENT_TEXT_VERSION } from "@/lib/recording-consent";
import { InLocale } from "@test/test-utils";

const TITLE = "Toplantı asistanı aydınlatma metni";

describe("RecordingNoticePage", () => {
  it("shows the notice as a draft, with the version the answers are stored with", async () => {
    render(<InLocale locale="tr">{await RecordingNoticePage()}</InLocale>);

    expect(
      screen.getByRole("heading", { level: 1, name: TITLE }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^TASLAK METİN/)).toBeInTheDocument();
    expect(
      screen.getByText(`Metin sürümü: ${RECORDING_CONSENT_TEXT_VERSION}`),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(7);
  });

  it("stays out of search engines while it is a draft", async () => {
    expect(await generateMetadata()).toEqual({
      title: TITLE,
      robots: { index: false, follow: false },
    });
  });
});
