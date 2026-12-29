import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MentorRequestDialog } from "@/components/mentors/mentor-request-dialog";
import {
  MentorRequestBlock,
  type MentorAvailabilitySlot,
} from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import { upcomingPreferenceDays } from "@/lib/mentor-availability-days";
import { writeNeedDraft } from "@/lib/mentor-request-need";
import {
  MentorshipRequestSubmissionError,
  submitMentorshipRequest,
} from "@/lib/mentorship-requests";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { mentorProfile } from "@test/fixtures/mentors";
import { freezeDate, InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({
    userId: "user-1",
    email: "sudenaz@example.com",
    fullName: "Sudenaz Yılmaz",
    jobTitle: "Mentee",
    role: UserRole.Mentee,
    organizationId: "org-1",
    organizationName: "Team TNT",
  }),
}));

vi.mock("@/lib/mentorship-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/mentorship-requests")>()),
  submitMentorshipRequest: vi.fn(),
}));

const startup = {
  organizationId: "org-1",
  name: "Team TNT",
  summary: "SaaS",
  sector: "",
  stage: "",
  technologies: [],
  confirmedProfile: false,
};

function renderDialog(slots: MentorAvailabilitySlot[] = []) {
  const onClose = vi.fn();
  const onSent = vi.fn();
  const { queryClient } = renderWithQueryClient(
    <MentorRequestDialog
      mentor={mentorProfile}
      slots={slots}
      startup={startup}
      onClose={onClose}
      onSent={onSent}
    />,
  );
  return { onClose, onSent, queryClient };
}

function fillPreference(index: number, date: string, time: string) {
  fireEvent.change(screen.getByLabelText(`${index}. tercih günü`), {
    target: { value: date },
  });
  fireEvent.change(screen.getByLabelText(`${index}. tercih saati`), {
    target: { value: time },
  });
}

describe("MentorRequestDialog", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(submitMentorshipRequest).mockReset();
    // Early morning, so "today at 10:00" is more than four hours away.
    freezeDate("2026-09-08T05:00:00");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("will not send a time sooner than four hours, and says so", () => {
    renderDialog();
    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "07:00");

    const send = screen.getByRole("button", { name: "Talebi gönder" });
    expect(send).toBeDisabled();
    expect(send).toHaveAccessibleDescription(
      "Tercih saatlerin en erken 4 saat sonrası olmalı.",
    );
  });

  it("warns about a time outside the mentor's hours but still lets it be sent", () => {
    const day = upcomingPreferenceDays()[0]?.value ?? "";
    renderDialog([
      {
        id: "slot-1",
        startsAt: `${day}T12:00:00`,
        durationMinutes: 60,
        booked: false,
      },
    ]);

    fillPreference(1, day, "12:30");
    expect(
      screen.queryByText(/mentorun müsait saatleri dışında/),
    ).not.toBeInTheDocument();

    fillPreference(2, day, "15:00");
    expect(
      screen.getByText(/mentorun müsait saatleri dışında: .*15:00\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Talebi gönder" })).toBeEnabled();
  });

  it("tells a mentor without open hours that a typed preference is enough", () => {
    renderDialog();

    expect(
      screen.getByText(
        /Mentörün şu an açık saati yok; yine de talep gönderebilirsin/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Talebi gönder" }),
    ).toHaveAccessibleDescription(
      "Göndermek için en az bir tercih günü ve saati gir.",
    );
  });

  it("keeps Talebi gönder disabled until at least one valid preference is entered", () => {
    renderDialog();
    const days = upcomingPreferenceDays();
    const first = days[0]?.value ?? "";

    const send = screen.getByRole("button", { name: "Talebi gönder" });
    expect(send).toBeDisabled();
    expect(screen.getByLabelText("1. tercih günü")).toBeInTheDocument();

    fillPreference(1, first, "");
    expect(send).toBeDisabled();
    expect(send).toHaveAccessibleDescription(
      "Başladığın her tercih için hem günü hem de saati gir ya da o satırı boş bırak.",
    );

    fillPreference(1, first, "10:00");
    expect(send).toBeEnabled();
    expect(send).not.toHaveAccessibleDescription();
  });

  it("sends the request with a single preferred day and time", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-1",
      status: "PENDING",
    });
    const user = userEvent.setup();
    const { onSent } = renderDialog();
    const days = upcomingPreferenceDays();
    const first = days[0]?.value ?? "";

    fillPreference(1, first, "10:00");

    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        mentorId: mentorProfile.id,
        requesterMessage: expect.stringMatching(
          /Tercih edilen saatler: .+ · 10:00/,
        ),
      }),
    );
    expect(onSent).toHaveBeenCalledWith("req-1");
  });

  it("sends the free times of a mentor with 45-minute meetings that are off the half hour", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-1",
      status: "PENDING",
    });
    const user = userEvent.setup();
    const day = upcomingPreferenceDays()[1]?.value ?? "";
    const { onSent } = renderDialog(
      ["09:00", "09:45", "10:30", "11:15"].map((time) => ({
        id: `slot-${time}`,
        startsAt: `${day}T${time}:00`,
        durationMinutes: 45,
        booked: false,
      })),
    );

    await user.click(screen.getByRole("button", { name: "09:45" }));
    await user.click(screen.getByRole("button", { name: "11:15" }));
    expect(screen.getByLabelText("1. tercih saati")).toHaveValue("09:45");
    expect(screen.getByLabelText("2. tercih saati")).toHaveValue("11:15");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requesterMessage: expect.stringContaining(
          `preferredSlots:${day}T09:45,${day}T11:15`,
        ),
      }),
    );
    expect(onSent).toHaveBeenCalledWith("req-1");
  });

  it("sends a typed time off the half hour", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-1",
      status: "PENDING",
    });
    const user = userEvent.setup();
    renderDialog();
    const day = upcomingPreferenceDays()[1]?.value ?? "";

    fillPreference(1, day, "11:15");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requesterMessage: expect.stringContaining(
          `preferredSlots:${day}T11:15`,
        ),
      }),
    );
  });

  it("asks to finish a second choice that has only its time", () => {
    renderDialog();
    fillPreference(1, upcomingPreferenceDays()[1]?.value ?? "", "10:00");
    fillPreference(2, "", "11:15");

    const send = screen.getByRole("button", { name: "Talebi gönder" });
    expect(send).toBeDisabled();
    expect(send).toHaveAccessibleDescription(
      "Başladığın her tercih için hem günü hem de saati gir ya da o satırı boş bırak.",
    );
  });

  it("shows the draft in English but saves the Turkish preset when it is left as is", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-1",
      status: "PENDING",
    });
    writeNeedDraft({
      topicId: "product",
      otherSummary: "",
      situationId: "focus",
      noneSummary: "",
      goalIds: ["decision"],
      goalNote: "",
    });
    const user = userEvent.setup();
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorRequestDialog
          mentor={mentorProfile}
          slots={[]}
          startup={startup}
          onClose={vi.fn()}
          onSent={vi.fn()}
        />
      </InLocale>,
    );

    expect(
      screen.getByDisplayValue(
        "We have lots of ideas but can't prioritize them.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Topic: Product")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Day for choice 1"), {
      target: { value: upcomingPreferenceDays()[0]?.value ?? "" },
    });
    fireEvent.change(screen.getByLabelText("Time for choice 1"), {
      target: { value: "10:00" },
    });
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        supportArea: "Ürün ve ürün yönetimi",
        summary: "Birçok fikir var ama önceliklendiremiyoruz.",
        expectedOutcome: "Bir karar vermek",
      }),
    );
  });

  it("asks where they are stuck when a title-less mentor leaves nothing to fall back on", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <MentorRequestDialog
        mentor={{
          ...mentorProfile,
          professionalTitle: "",
          recommendationReasons: [],
        }}
        slots={[]}
        startup={startup}
        onClose={vi.fn()}
        onSent={vi.fn()}
      />,
    );

    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "10:00");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(
      screen.getByText("Nerede takıldığını kısaca yaz."),
    ).toBeInTheDocument();
    expect(submitMentorshipRequest).not.toHaveBeenCalled();
  });

  it("sends the request with three preferred days and times", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-1",
      status: "PENDING",
    });
    const user = userEvent.setup();
    const { onSent } = renderDialog();
    const days = upcomingPreferenceDays();
    const first = days[0]?.value ?? "";
    const second = days[1]?.value ?? "";
    const third = days[2]?.value ?? "";

    fillPreference(1, first, "10:00");
    fillPreference(2, second, "10:30");
    fillPreference(3, third, "14:00");

    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        mentorId: mentorProfile.id,
        requesterMessage: expect.stringMatching(
          /Tercih edilen saatler: .+ · 10:00, .+ · 10:30, .+ · 14:00/,
        ),
      }),
    );
    expect(onSent).toHaveBeenCalledWith("req-1");
  });

  it("says the mentor filled up meanwhile, with the way to the others, and reads the lists again", async () => {
    vi.mocked(submitMentorshipRequest).mockRejectedValue(
      new MentorshipRequestSubmissionError(
        "Bu mentorun kontenjanı dolu.",
        MentorRequestBlock.Full,
      ),
    );
    const user = userEvent.setup();
    const { onClose, onSent, queryClient } = renderDialog();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "10:00");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(
      await screen.findByRole("dialog", { name: "Talebin gönderilmedi" }),
    ).toHaveTextContent(/Kemal şu anda .*yeni bir girişimden talep alamıyor/);
    expect(
      screen.getByRole("link", { name: "Diğer mentorlara bak" }),
    ).toHaveAttribute("href", "/mentorships?tab=mentor-pool");
    expect(
      screen.queryByRole("button", { name: "Talebi gönder" }),
    ).not.toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["mentors"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["mentor-page"] });
    expect(onSent).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Kapat" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps the form when the mentor's week or month for those times is full, so other times can be picked", async () => {
    vi.mocked(submitMentorshipRequest).mockRejectedValue(
      new MentorshipRequestSubmissionError(
        "Görüşme sınırı doldu.",
        MentorRequestBlock.MeetingCap,
      ),
    );
    const user = userEvent.setup();
    const { onSent, queryClient } = renderDialog();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "10:00");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mentorun seçtiğin zamana denk gelen haftası ya da ayı dolu. Başka bir gün ve saat seç.",
    );
    expect(
      screen.queryByRole("dialog", { name: "Talebin gönderilmedi" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Talebi gönder" }),
    ).toBeInTheDocument();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["mentor-page"] });
    expect(onSent).not.toHaveBeenCalled();
  });

  it("keeps the form and shows the message on any other failure, so it can be sent again", async () => {
    vi.mocked(submitMentorshipRequest)
      .mockRejectedValueOnce(
        new MentorshipRequestSubmissionError("Sunucuya ulaşılamadı."),
      )
      .mockResolvedValueOnce({ id: "req-1", status: "PENDING" });
    const user = userEvent.setup();
    const { onSent } = renderDialog();

    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "10:00");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sunucuya ulaşılamadı.",
    );

    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));
    await waitFor(() => expect(onSent).toHaveBeenCalledWith("req-1"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("fills a new request in from the last one, and lets the topic change", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-2",
      status: "PENDING",
    });
    // A need described on the way to another mentor is not what this chat is about.
    writeNeedDraft({
      topicId: "finance",
      otherSummary: "",
      situationId: "onboarding",
      noneSummary: "",
      goalIds: ["next-steps"],
      goalNote: "",
    });
    const user = userEvent.setup();
    renderWithQueryClient(
      <MentorRequestDialog
        mentor={mentorProfile}
        slots={[]}
        startup={startup}
        previous={menteeRequestFixture({
          supportArea: "Pazar araştırması",
          summary: "Pazarı bilmiyoruz",
          expectedOutcome: "Net bir plan",
        })}
        onClose={vi.fn()}
        onSent={vi.fn()}
      />,
    );

    expect(screen.getByDisplayValue("Pazarı bilmiyoruz")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Net bir plan")).toBeInTheDocument();
    expect(screen.getByText("Startup: Team TNT")).toBeInTheDocument();
    const topic = screen.getByRole("combobox", { name: "Konu" });
    expect(topic).toHaveValue("Pazar araştırması");

    await user.selectOptions(topic, "MVP testi");
    expect(screen.getByText("Konu: MVP testi")).toBeInTheDocument();
    fillPreference(1, upcomingPreferenceDays()[0]?.value ?? "", "10:00");
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        supportArea: "MVP testi",
        summary: "Pazarı bilmiyoruz",
        expectedOutcome: "Net bir plan",
      }),
    );
  });
});
