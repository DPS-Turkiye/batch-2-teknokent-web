import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TeamDetailDrawer } from "@/components/coordinator/team-detail-drawer";
import type { ClosableRequest } from "@/interfaces/coordinator-program";
import { Edition } from "@/interfaces/edition";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { getProgramTeamDetail } from "@/lib/client/coordinator-programs";
import { closeRequestAsStaff } from "@/lib/client/mentor-requests";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({ edition: Edition.Teknokent }),
}));
vi.mock("@/components/coordinator/team-phase", () => ({
  TeamPhase: () => null,
}));
vi.mock("@/lib/client/coordinator-programs", () => ({
  getProgramTeamDetail: vi.fn(),
}));
vi.mock("@/lib/client/mentor-requests", () => ({
  closeRequestAsStaff: vi.fn(),
}));

const waiting: ClosableRequest = {
  id: "req-waiting",
  mentorName: "Deniz Arı",
  topic: "Satış stratejisi",
  status: MentorshipRequestStatus.Pending,
  createdAt: "2026-12-01T09:00:00Z",
  meetingAt: null,
};

const planned: ClosableRequest = {
  id: "req-planned",
  mentorName: "Ece Taş",
  topic: "Yatırım sunumu",
  status: MentorshipRequestStatus.Accepted,
  createdAt: "2026-12-02T09:00:00Z",
  meetingAt: "2027-01-05T10:00:00Z",
};

const accepted: ClosableRequest = {
  ...planned,
  id: "req-accepted",
  mentorName: "Can Er",
  meetingAt: null,
};

function teamWith(closableRequests: ClosableRequest[]) {
  return {
    organizationId: "org-1",
    name: "Döngü",
    sector: null,
    lead: null,
    code: null,
    members: [],
    mentorships: [],
    closableRequests,
  };
}

function render() {
  const onClose = vi.fn<() => void>();
  renderWithQueryClient(
    <TeamDetailDrawer
      programId="program-1"
      organizationId="org-1"
      onCopyCode={vi.fn()}
      onClose={onClose}
    />,
  );
  return { onClose, user: userEvent.setup() };
}

const closeButton = (mentor: string) =>
  screen.findByRole("button", { name: `${mentor} ile açılan talebi kapat` });

describe("the team panel's mentorship requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProgramTeamDetail).mockResolvedValue(
      teamWith([waiting, planned, accepted]),
    );
    vi.mocked(closeRequestAsStaff).mockResolvedValue(undefined);
  });

  it("shows where each request stands", async () => {
    render();

    expect(await screen.findByText(/Yanıt bekliyor/)).toBeInTheDocument();
    expect(screen.getByText(/Kabul edildi, görüşme yok/)).toBeInTheDocument();
    expect(screen.getByText(/Görüşme: .*2027/)).toBeInTheDocument();
  });

  it("closes a request with the trimmed reason, then loads the team again", async () => {
    const { user } = render();
    await user.click(await closeButton("Deniz Arı"));
    const dialog = screen.getByRole("dialog", { name: /Deniz Arı/ });
    const save = within(dialog).getByRole("button", { name: "Talebi kapat" });
    expect(save).toBeDisabled();

    vi.mocked(getProgramTeamDetail).mockResolvedValue(teamWith([]));
    await user.type(
      within(dialog).getByRole("textbox", { name: "Nedenini yaz" }),
      "  Yanlış mentora gitti ",
    );
    await user.click(save);

    await waitFor(() =>
      expect(screen.queryByText("Mentorluk talepleri")).not.toBeInTheDocument(),
    );
    expect(
      vi.mocked(closeRequestAsStaff).mock.calls.map(([sent]) => sent),
    ).toEqual([{ id: "req-waiting", reason: "Yanlış mentora gitti" }]);
    expect(
      screen.getByText(
        "Talep kapatıldı; talebi gönderen kişi ve mentor nedenini görecek.",
      ),
    ).toBeInTheDocument();
  });

  it("warns that a planned meeting is cancelled too", async () => {
    const { user } = render();

    await user.click(await closeButton("Ece Taş"));

    expect(
      screen.getByText(/tarihli görüşme de iptal edilir/),
    ).toBeInTheDocument();
  });

  it("keeps the dialog and the typed reason when the close is refused", async () => {
    vi.mocked(closeRequestAsStaff).mockRejectedValue(
      new Error("Bu talebin görüşmesi başlamış."),
    );
    const { user } = render();
    await user.click(await closeButton("Ece Taş"));
    await user.type(
      screen.getByRole("textbox", { name: "Nedenini yaz" }),
      "Yanlış",
    );
    await user.click(screen.getByRole("button", { name: "Talebi kapat" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bu talebin görüşmesi başlamış.",
    );
    expect(screen.getByRole("textbox", { name: "Nedenini yaz" })).toHaveValue(
      "Yanlış",
    );
    // The list may be out of date, so it loads again.
    await waitFor(() => expect(getProgramTeamDetail).toHaveBeenCalledTimes(2));
  });

  it("keeps the refusal readable when the request has left the list meanwhile", async () => {
    vi.mocked(closeRequestAsStaff).mockRejectedValue(
      new Error("Bu talep zaten kapanmış."),
    );
    const { user } = render();
    await user.click(await closeButton("Can Er"));
    await user.type(
      screen.getByRole("textbox", { name: "Nedenini yaz" }),
      "Yanlış",
    );
    vi.mocked(getProgramTeamDetail).mockResolvedValue(teamWith([]));
    await user.click(screen.getByRole("button", { name: "Talebi kapat" }));

    await waitFor(() =>
      expect(screen.queryByText("Mentorluk talepleri")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bu talep zaten kapanmış.",
    );
  });

  it("closes only the dialog on Escape, wherever the focus is, not the panel behind it", async () => {
    const { user, onClose } = render();
    await user.click(await closeButton("Can Er"));
    expect(screen.getByRole("textbox", { name: "Nedenini yaz" })).toHaveFocus();

    await user.click(screen.getByText(/^Talep kapanır\./));
    await user.keyboard("{Escape}");

    expect(
      screen.queryByRole("textbox", { name: "Nedenini yaz" }),
    ).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(await closeButton("Can Er")).toHaveFocus();
  });

  it("leaves the section out when there is nothing to close", async () => {
    vi.mocked(getProgramTeamDetail).mockResolvedValue(teamWith([]));
    render();

    expect(await screen.findByText("Döngü")).toBeInTheDocument();
    expect(screen.queryByText("Mentorluk talepleri")).not.toBeInTheDocument();
  });
});
