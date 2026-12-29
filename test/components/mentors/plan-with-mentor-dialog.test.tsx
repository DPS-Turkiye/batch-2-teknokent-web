import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PlanWithMentorDialog } from "@/components/mentors/plan-with-mentor-dialog";
import { useMentorPage, useStartupContext } from "@/hooks/use-mentor-pages";
import { mentorshipRequestsQueryKey } from "@/hooks/use-mentorship-requests";
import { MentorRequestBlock } from "@/interfaces/mentor";
import { UserRole } from "@/interfaces/session";
import { NO_STARTUP } from "@/lib/client/startup-context";
import { submitMentorshipRequest } from "@/lib/mentorship-requests";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { mentorProfile } from "@test/fixtures/mentors";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({
    userId: "mentee-1",
    fullName: "Sudenaz Yılmaz",
    role: UserRole.Mentee,
    organizationId: "org-1",
  }),
}));
vi.mock("@/hooks/use-mentor-pages", () => ({
  useMentorPage: vi.fn(),
  useStartupContext: vi.fn(),
}));
vi.mock("@/lib/mentorship-requests", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/mentorship-requests")>()),
  submitMentorshipRequest: vi.fn(),
}));

type MentorPage = ReturnType<typeof useMentorPage>;

const TOMORROW = new Date();
TOMORROW.setDate(TOMORROW.getDate() + 1);
TOMORROW.setHours(10, 0, 0, 0);

function showMentor(overrides: Partial<MentorPage> = {}) {
  vi.mocked(useMentorPage).mockReturnValue({
    isLoading: false,
    isError: false,
    page: { mentor: mentorProfile, viewOnlyPrograms: null },
    slots: [
      {
        id: "slot-1",
        startsAt: TOMORROW.toISOString(),
        durationMinutes: 60,
        booked: false,
      },
    ],
    ...overrides,
  });
}

function renderPlan() {
  const onClose = vi.fn();
  const view = renderWithQueryClient(
    <PlanWithMentorDialog
      mentorId={mentorProfile.id}
      previous={menteeRequestFixture({ summary: "Pazarı bilmiyoruz" })}
      onClose={onClose}
    />,
  );
  return { onClose, ...view };
}

describe("PlanWithMentorDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    showMentor();
    vi.mocked(useStartupContext).mockReturnValue({
      isLoading: false,
      startup: { ...NO_STARTUP, name: "Team TNT" },
    } as ReturnType<typeof useStartupContext>);
  });

  it("sends a normal request for one of the mentor's free times, then refreshes the chat", async () => {
    vi.mocked(submitMentorshipRequest).mockResolvedValue({
      id: "req-2",
      status: "PENDING",
    });
    const user = userEvent.setup();
    const { onClose, queryClient } = renderPlan();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    expect(screen.getByText("Startup: Team TNT")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "10:00" }));
    await user.click(screen.getByRole("button", { name: "Talebi gönder" }));

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(submitMentorshipRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        mentorId: mentorProfile.id,
        summary: "Pazarı bilmiyoruz",
      }),
    );
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: mentorshipRequestsQueryKey(UserRole.Mentee),
    });
  });

  it("waits for the mentor's times", () => {
    showMentor({ isLoading: true, page: null });
    renderPlan();

    expect(
      screen.getByRole("dialog", { name: "Yükleniyor…" }),
    ).toBeInTheDocument();
  });

  it("says the information did not load, rather than that the mentor is closed", () => {
    showMentor({ isError: true, page: null });
    renderPlan();

    expect(
      screen.getByRole("dialog", { name: "Bilgiler yüklenemedi" }),
    ).toBeInTheDocument();
  });

  it("closes the popup with Escape", async () => {
    const { onClose } = renderPlan();

    await userEvent.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each<[string, Partial<MentorPage>]>([
    ["is gone", { page: null }],
    [
      "may only be looked at",
      { page: { mentor: mentorProfile, viewOnlyPrograms: ["METU Stars"] } },
    ],
  ])("says so when the mentor %s", async (_case, page) => {
    showMentor(page);
    const { onClose } = renderPlan();

    expect(
      screen.getByRole("dialog", { name: "Şu an talep gönderemezsin" }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Kapat" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("explains a mentor who takes no request now", () => {
    showMentor({
      page: {
        mentor: { ...mentorProfile, requestBlock: MentorRequestBlock.Full },
        viewOnlyPrograms: null,
      },
    });
    renderPlan();

    expect(
      screen.queryByRole("button", { name: "Talebi gönder" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Diğer mentorlara bak" }),
    ).toBeInTheDocument();
  });
});
