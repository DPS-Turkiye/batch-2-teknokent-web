import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackButton } from "@/components/dashboard/feedback-button";
import { PlatformFeedbackKind } from "@/interfaces/platform-feedback";
import { submitPlatformFeedback } from "@/lib/client/platform-feedback";
import { FeedbackTone } from "@/types/feedback-tone";
import { platformFeedback } from "@test/fixtures/platform-feedback";
import { InLocale } from "@test/test-utils";

vi.mock("@/lib/client/platform-feedback", () => ({
  submitPlatformFeedback: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(submitPlatformFeedback).mockResolvedValue(platformFeedback());
});

describe("FeedbackButton", () => {
  it("opens an accessible tray, preserves a closed draft and restores keyboard focus", async () => {
    const user = userEvent.setup();
    render(<FeedbackButton tone={FeedbackTone.Mentee} />);
    const trigger = screen.getByRole("button", { name: "Geri bildirim" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Görüşünü paylaş" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      within(dialog).getByRole("button", { name: "Gönder" }),
    ).toBeDisabled();
    await user.type(screen.getByLabelText("Başlık"), "Yeni bir fikir");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(screen.getByLabelText("Başlık")).toHaveValue("Yeni bir fikir");
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("changes category, submits a suggestion and shows a translated success state", async () => {
    const user = userEvent.setup();
    render(<FeedbackButton tone={FeedbackTone.Mentee} />);
    await user.click(screen.getByRole("button", { name: "Geri bildirim" }));
    await user.click(screen.getByRole("button", { name: "Öneri" }));
    expect(screen.getByRole("button", { name: "Öneri" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByPlaceholderText(
        "Fikrini ve sana nasıl yardımcı olacağını anlat…",
      ),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Başlık"), "Takvim");
    await user.type(
      screen.getByLabelText("Mesajın"),
      "Takvim kısayolu ekleyebilir misiniz?",
    );
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    expect(submitPlatformFeedback).toHaveBeenCalledWith({
      kind: PlatformFeedbackKind.Suggestion,
      subject: "Takvim",
      message: "Takvim kısayolu ekleyebilir misiniz?",
      language: "tr",
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Paylaştığın için teşekkürler!",
    );
    await user.click(screen.getByRole("button", { name: "Tamam" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("updates every label and error when language changes without losing the draft", async () => {
    vi.mocked(submitPlatformFeedback).mockRejectedValue(new Error("offline"));
    const user = userEvent.setup();
    const { rerender } = render(
      <InLocale locale="tr">
        <FeedbackButton tone={FeedbackTone.Mentee} />
      </InLocale>,
    );
    await user.click(screen.getByRole("button", { name: "Geri bildirim" }));
    await user.type(screen.getByLabelText("Başlık"), "Calendar");
    await user.type(screen.getByLabelText("Mesajın"), "Please add a shortcut.");
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mesajın gönderilemedi",
    );

    rerender(
      <InLocale locale="en">
        <FeedbackButton tone={FeedbackTone.Mentee} />
      </InLocale>,
    );

    expect(
      screen.getByRole("dialog", { name: "Share your thoughts" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Suggestion" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Subject")).toHaveValue("Calendar");
    expect(screen.getByLabelText("Your message")).toHaveValue(
      "Please add a shortcut.",
    );
    expect(
      screen.getByText(
        "Your message, name and email address are shared with the admins.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Your message could not be sent.",
    );
    expect(screen.getByRole("button", { name: "Send feedback" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Close feedback panel" }),
    ).toBeInTheDocument();
  });

  it.each([
    [
      FeedbackTone.Mentee,
      "bg-[#b94f12]",
      "focus:border-[#e86f22]",
      "text-[#b94f12]",
    ],
    [
      FeedbackTone.Mentor,
      "bg-brand-mentor-strong",
      "focus:border-brand-mentor-primary",
      "text-brand-mentor-strong",
    ],
    [
      FeedbackTone.Workspace,
      "bg-action-primary-bg",
      "focus:border-border-selected",
      "text-text-accent",
    ],
  ])(
    "paints the %s button, its fields, category and send button in that area's colors",
    async (tone, fill, fieldFocus, selected) => {
      const user = userEvent.setup();
      render(<FeedbackButton tone={tone} />);
      const trigger = screen.getByRole("button", { name: "Geri bildirim" });
      expect(trigger).toHaveClass(fill);

      await user.click(trigger);
      const dialog = within(screen.getByRole("dialog"));
      expect(dialog.getByRole("button", { name: "Gönder" })).toHaveClass(fill);
      expect(dialog.getByLabelText("Başlık")).toHaveClass(fieldFocus);
      expect(dialog.getByLabelText("Mesajın")).toHaveClass(fieldFocus);
      expect(dialog.getByRole("button", { pressed: true })).toHaveClass(
        selected,
      );
    },
  );

  it("leaves the disabled send button without a hover effect", async () => {
    const user = userEvent.setup();
    render(<FeedbackButton tone={FeedbackTone.Mentee} />);
    await user.click(screen.getByRole("button", { name: "Geri bildirim" }));

    const send = screen.getByRole("button", { name: "Gönder" });
    expect(send).toBeDisabled();
    expect(send.className).not.toMatch(/(^|\s)hover:/);
    expect(send).toHaveClass("enabled:hover:brightness-90");
  });

  it("keeps the mentee orange off a mentor's button", () => {
    render(<FeedbackButton tone={FeedbackTone.Mentor} />);

    const trigger = screen.getByRole("button", { name: "Geri bildirim" });
    expect(trigger.className).not.toMatch(/#b94f12|#e86f22/);
  });
});
