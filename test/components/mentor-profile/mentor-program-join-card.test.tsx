import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorProgramJoinCard } from "@/components/mentor-profile/mentor-program-join-card";
import { useMentorProgramJoin } from "@/hooks/use-mentor-program-join";
import { ProgramMentorStatus } from "@/interfaces/program";
import { InLocale } from "@test/test-utils";

vi.mock("@/hooks/use-mentor-program-join", () => ({
  useMentorProgramJoin: vi.fn(),
}));

type Join = ReturnType<typeof useMentorProgramJoin>;

const actions = {
  openPicker: vi.fn<Join["openPicker"]>(),
  closePicker: vi.fn<Join["closePicker"]>(),
  togglePick: vi.fn<Join["togglePick"]>(),
  send: vi.fn<Join["send"]>(),
};

function join(overrides: Partial<Join> = {}): Join {
  return {
    memberships: [
      {
        programId: "seed",
        programName: "Seed",
        status: ProgramMentorStatus.Accepted,
      },
      {
        programId: "stars",
        programName: "METUStars",
        status: ProgramMentorStatus.Pending,
      },
      {
        programId: "growth",
        programName: "Growth",
        status: ProgramMentorStatus.Rejected,
      },
    ],
    joinable: [
      { id: "kulucka", name: "Kuluçka" },
      { id: "hizlandirma", name: "Hızlandırma" },
    ],
    isLoading: false,
    isError: false,
    isPicking: false,
    picked: [],
    isSending: false,
    canSend: false,
    ...actions,
    ...overrides,
  };
}

function renderCard(overrides: Partial<Join> = {}) {
  vi.mocked(useMentorProgramJoin).mockReturnValue(join(overrides));
  return render(
    <InLocale locale="tr">
      <MentorProgramJoinCard mentorId="mentor-1" />
    </InLocale>,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("MentorProgramJoinCard", () => {
  it("shows each program with its coordinator's decision", () => {
    renderCard();

    const card = screen.getByRole("region", { name: "Program üyeliklerin" });
    const rows = within(card).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "SeedOnaylandı",
      "METUStarsKoordinatör onayı bekleniyor",
      "GrowthReddedildi",
    ]);
    expect(useMentorProgramJoin).toHaveBeenCalledWith("mentor-1");
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("opens the picker from Başka bir programa katıl", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(
      screen.getByRole("button", { name: "Başka bir programa katıl" }),
    );

    expect(actions.openPicker).toHaveBeenCalledTimes(1);
  });

  it("lists the open programs to tick and sends the ticked ones", async () => {
    const user = userEvent.setup();
    renderCard({ isPicking: true, picked: ["kulucka"], canSend: true });

    const group = screen.getByRole("group", {
      name: "Katılmak istediğin programları seç",
    });
    expect(
      within(group).getByRole("checkbox", { name: "Kuluçka" }),
    ).toBeChecked();
    const other = within(group).getByRole("checkbox", { name: "Hızlandırma" });
    expect(other).not.toBeChecked();

    await user.click(other);
    expect(actions.togglePick).toHaveBeenCalledWith("hizlandirma");

    await user.click(screen.getByRole("button", { name: "Talep gönder" }));
    expect(actions.send).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Vazgeç" }));
    expect(actions.closePicker).toHaveBeenCalledTimes(1);
  });

  it("moves focus into the picker when it opens and back to the button when it closes", () => {
    vi.mocked(useMentorProgramJoin).mockReturnValue(join());
    const { rerender } = render(
      <InLocale locale="tr">
        <MentorProgramJoinCard mentorId="mentor-1" />
      </InLocale>,
    );

    vi.mocked(useMentorProgramJoin).mockReturnValue(join({ isPicking: true }));
    rerender(
      <InLocale locale="tr">
        <MentorProgramJoinCard mentorId="mentor-1" />
      </InLocale>,
    );
    expect(screen.getByRole("checkbox", { name: "Kuluçka" })).toHaveFocus();

    vi.mocked(useMentorProgramJoin).mockReturnValue(join());
    rerender(
      <InLocale locale="tr">
        <MentorProgramJoinCard mentorId="mentor-1" />
      </InLocale>,
    );
    expect(
      screen.getByRole("button", { name: "Başka bir programa katıl" }),
    ).toHaveFocus();
  });

  it("holds Talep gönder until a program is ticked", () => {
    renderCard({ isPicking: true });

    expect(screen.getByRole("button", { name: "Talep gönder" })).toBeDisabled();
  });

  it("locks the picker while the requests are being sent", () => {
    renderCard({
      isPicking: true,
      picked: ["kulucka"],
      isSending: true,
    });

    expect(
      screen.getByRole("button", { name: "Gönderiliyor..." }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Vazgeç" })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: "Kuluçka" })).toBeDisabled();
  });

  it("says so when no other program is open", () => {
    renderCard({ isPicking: true, joinable: [] });

    expect(
      screen.getByText("Şu an katılabileceğin başka açık program yok."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Talep gönder" })).toBeNull();
  });

  it("says when the mentor is in no program yet", () => {
    renderCard({ memberships: [] });

    expect(
      screen.getByText("Henüz bir programda değilsin."),
    ).toBeInTheDocument();
  });

  it("shows loading, then a load failure", () => {
    const { unmount } = renderCard({ isLoading: true });
    expect(screen.getByRole("status")).toHaveTextContent("Yükleniyor...");
    unmount();

    renderCard({ isError: true });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Programların yüklenemedi.",
    );
    expect(
      screen.queryByRole("button", { name: "Başka bir programa katıl" }),
    ).toBeNull();
  });
});
