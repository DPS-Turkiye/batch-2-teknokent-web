import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MentorRequestReviewDialog } from "@/components/mentorships/mentor-request-review-dialog";
import { useMentorMeetingDuration } from "@/hooks/use-mentor-meeting-duration";
import { MentorshipFormat } from "@/types/mentor-request";
import { MentorReviewMode } from "@/types/mentorship";
import { mentorshipRequest } from "@test/fixtures/mentorship-requests";
import { freezeDate, InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/hooks/use-mentor-meeting-duration", () => ({
  useMentorMeetingDuration: vi.fn(() => ({ minutes: 45, ready: true })),
}));

const onPropose = vi.fn();

function renderProposeForm() {
  renderWithQueryClient(
    <MentorRequestReviewDialog
      request={mentorshipRequest({ id: "req-1" })}
      initialMode={MentorReviewMode.Propose}
      isPending={false}
      error=""
      onClose={vi.fn()}
      onAccept={vi.fn()}
      onPropose={onPropose}
      onAskInfo={vi.fn()}
    />,
  );
}

async function fillRow(number: number, date: string, time: string) {
  await userEvent.selectOptions(
    screen.getByRole("combobox", { name: `${number}. öneri günü` }),
    date,
  );
  fireEvent.change(screen.getByLabelText(`${number}. öneri saati`), {
    target: { value: time },
  });
}

describe("MentorRequestReviewDialog proposing the mentor's own times", () => {
  beforeEach(() => {
    freezeDate("2026-11-18T09:00:00");
  });

  afterEach(() => {
    vi.useRealTimers();
    onPropose.mockReset();
  });

  it("marks a row that starts within four hours, says why and keeps Gönder off", async () => {
    renderProposeForm();

    await fillRow(1, "2026-11-20", "14:00");
    await userEvent.click(
      screen.getByRole("button", { name: "+ Bir tane daha ekle" }),
    );
    await fillRow(2, "2026-11-18", "11:00");

    const hint = screen.getByText(
      "Öneri saatlerin en erken 4 saat sonrası olmalı.",
    );
    const tooSoonTime = screen.getByLabelText("2. öneri saati");
    expect(tooSoonTime).toHaveAttribute("aria-invalid", "true");
    expect(tooSoonTime).toHaveClass("border-red-400");
    expect(
      screen.getByRole("combobox", { name: "2. öneri günü" }),
    ).toHaveAttribute("aria-describedby", hint.id);
    expect(screen.getByLabelText("1. öneri saati")).not.toHaveAttribute(
      "aria-invalid",
    );
    const send = screen.getByRole("button", { name: "Önerileri gönder" });
    expect(send).toBeDisabled();
    expect(send).toHaveAttribute("aria-describedby", hint.id);
  });

  it("sends every entered time once the too-soon row is moved later", async () => {
    renderProposeForm();

    await fillRow(1, "2026-11-20", "14:00");
    await userEvent.click(
      screen.getByRole("button", { name: "+ Bir tane daha ekle" }),
    );
    await fillRow(2, "2026-11-18", "11:00");
    fireEvent.change(screen.getByLabelText("2. öneri saati"), {
      target: { value: "13:00" },
    });

    expect(
      screen.queryByText("Öneri saatlerin en erken 4 saat sonrası olmalı."),
    ).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Önerileri gönder" }),
    );

    expect(onPropose).toHaveBeenCalledWith(
      [
        { date: "2026-11-20", time: "14:00" },
        { date: "2026-11-18", time: "13:00" },
      ],
      [],
    );
  });

  it("asks for a day and time before anything is entered", () => {
    renderProposeForm();

    expect(
      screen.getByText("Göndermek için en az bir öneri günü ve saati gir."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Önerileri gönder" }),
    ).toBeDisabled();
  });

  it("words the reason as the mentor's proposal in English too", () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorRequestReviewDialog
          request={mentorshipRequest({ id: "req-1" })}
          initialMode={MentorReviewMode.Propose}
          isPending={false}
          error=""
          onClose={vi.fn()}
          onAccept={vi.fn()}
          onPropose={onPropose}
          onAskInfo={vi.fn()}
        />
      </InLocale>,
    );

    expect(
      screen.getByText("To send, enter at least one proposed day and time."),
    ).toBeInTheDocument();
  });
});

describe("MentorRequestReviewDialog accepting one of the mentee's times", () => {
  const withTime = mentorshipRequest({
    id: "req-1",
    requesterMessage: [
      "Tercih edilen saatler: 24 Kasım Salı · 10:00",
      "preferredSlots:2026-11-24T10:00",
    ].join("\n"),
  });

  beforeEach(() => {
    freezeDate("2026-11-18T09:00:00");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 45,
      ready: true,
    });
  });

  function renderAccept(onAccept = vi.fn()) {
    renderWithQueryClient(
      <MentorRequestReviewDialog
        request={withTime}
        initialMode={MentorReviewMode.Accept}
        isPending={false}
        error=""
        onClose={vi.fn()}
        onAccept={onAccept}
        onPropose={vi.fn()}
        onAskInfo={vi.fn()}
      />,
    );
    return onAccept;
  }

  it("shows the time at the mentor's own meeting length", async () => {
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 30,
      ready: true,
    });
    const onAccept = renderAccept();

    await userEvent.click(
      screen.getByRole("button", { name: "24 Kas 10:00–10:30" }),
    );
    await userEvent.click(
      screen.getByRole("button", {
        name: "Bu saati onaylıyorum: 24 Kas 10:00–10:30",
      }),
    );

    expect(onAccept).toHaveBeenCalled();
  });

  it("keeps the accept off until the mentor's meeting length is known", async () => {
    vi.mocked(useMentorMeetingDuration).mockReturnValue({
      minutes: 45,
      ready: false,
    });
    renderAccept();

    await userEvent.click(
      screen.getByRole("button", { name: "24 Kas 10:00–10:45" }),
    );

    expect(
      screen.getByRole("button", {
        name: "Bu saati onaylıyorum: 24 Kas 10:00–10:45",
      }),
    ).toBeDisabled();
  });
});

describe("MentorRequestReviewDialog format", () => {
  it("names the format the request was sent with, with its hint", () => {
    renderWithQueryClient(
      <MentorRequestReviewDialog
        request={mentorshipRequest({
          mentorshipFormat: MentorshipFormat.ShortTerm,
        })}
        isPending={false}
        error=""
        onClose={vi.fn()}
        onAccept={vi.fn()}
        onPropose={vi.fn()}
        onAskInfo={vi.fn()}
      />,
    );

    expect(screen.getByText("Kısa mentorluk süreci")).toBeInTheDocument();
    expect(
      screen.getByText("Bu talep kısa bir mentorluk süreci içindir."),
    ).toBeInTheDocument();
  });
});
