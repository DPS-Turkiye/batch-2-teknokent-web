import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityWeekPrompt } from "@/components/mentor-profile/availability-week-prompt";
import type { useAvailabilityWeekPrompt } from "@/hooks/use-availability-week";

type Prompt = ReturnType<typeof useAvailabilityWeekPrompt>;

const prompt = vi.hoisted(() => {
  const state: Prompt = {
    isOpen: true,
    isEditing: false,
    rangeLabel: "",
    isBusy: false,
    confirm: vi.fn(),
    dismiss: vi.fn(),
    update: vi.fn(),
    closeEditor: vi.fn(),
  };
  return state;
});

vi.mock("@/hooks/use-availability-week", () => ({
  useAvailabilityWeekPrompt: () => prompt,
}));

vi.mock("@/components/mentor-profile/availability-dialog", () => ({
  pillButtonClass: "",
  AvailabilityDialog: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>
      availability editor
    </button>
  ),
}));

describe("AvailabilityWeekPrompt", () => {
  beforeEach(() => {
    Object.assign(prompt, {
      isOpen: true,
      isEditing: false,
      rangeLabel: "7 – 13 Aralık",
      isBusy: false,
      confirm: vi.fn(),
      dismiss: vi.fn(),
      update: vi.fn(),
      closeEditor: vi.fn(),
    } satisfies Prompt);
  });

  it("asks about this week's times and says what happens if ignored", () => {
    render(<AvailabilityWeekPrompt />);

    expect(
      screen.getByRole("dialog", {
        name: "Bu haftaki müsait saatlerin doğru mu?",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bu hafta: 7 – 13 Aralık")).toBeInTheDocument();
    expect(
      screen.getByText(/alınmış randevular hiçbir durumda silinmez/),
    ).toBeInTheDocument();
  });

  it("hands each answer to the hook", async () => {
    const user = userEvent.setup();
    render(<AvailabilityWeekPrompt />);

    await user.click(screen.getByRole("button", { name: "Saatlerim doğru" }));
    await user.click(
      screen.getByRole("button", { name: "Saatlerimi güncelle" }),
    );
    await user.click(screen.getByRole("button", { name: "Daha sonra" }));

    expect(prompt.confirm).toHaveBeenCalledOnce();
    expect(prompt.update).toHaveBeenCalledOnce();
    expect(prompt.dismiss).toHaveBeenCalledOnce();
  });

  it("holds the answers while one is on its way", () => {
    prompt.isBusy = true;
    render(<AvailabilityWeekPrompt />);

    for (const name of ["Saatlerim doğru", "Saatlerimi güncelle", "Daha sonra"])
      expect(screen.getByRole("button", { name })).toBeDisabled();
  });

  it("shows nothing when there is nothing to ask", () => {
    prompt.isOpen = false;
    const { container } = render(<AvailabilityWeekPrompt />);

    expect(container).toBeEmptyDOMElement();
  });

  it("opens the availability editor in place of the prompt", async () => {
    const user = userEvent.setup();
    prompt.isOpen = false;
    prompt.isEditing = true;
    render(<AvailabilityWeekPrompt />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "availability editor" }),
    );
    expect(prompt.closeEditor).toHaveBeenCalledOnce();
  });
});
