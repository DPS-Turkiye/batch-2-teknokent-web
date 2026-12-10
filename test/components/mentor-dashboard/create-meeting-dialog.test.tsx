import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CreateMeetingDialog } from "@/components/mentor-dashboard/create-meeting-dialog";
import type { MeetingPreview } from "@/interfaces/meeting";
import type { Program } from "@/interfaces/program";
import type { RegularMentorship } from "@/interfaces/regular-mentorship";
import { postMeetingPreview } from "@/lib/client/meetings";
import { fixedOrangeClasses } from "@test/accent";
import { program } from "@test/fixtures/program";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/meetings", () => ({ postMeetingPreview: vi.fn() }));

const regular: RegularMentorship = {
  id: "reg-1",
  mentorId: "mentor-1",
  mentorName: "Nihan Öztürk",
  organizationId: "org-9",
  organizationName: "Orbit",
  status: "ACTIVE",
  startDate: "2026-09-01",
  endDate: null,
  daysPerWeek: 2,
  goals: null,
  goalItems: [],
  progressPercent: 0,
};

function dialog(
  regularMentorships: RegularMentorship[] = [],
  {
    startAt = null,
    onSubmit = vi.fn(),
    error = null,
    programs = [],
    durationMinutes = 30,
  }: {
    startAt?: Date | null;
    durationMinutes?: number;
    onSubmit?: ComponentProps<typeof CreateMeetingDialog>["onSubmit"];
    error?: Error | null;
    programs?: Program[];
  } = {},
) {
  return (
    <CreateMeetingDialog
      mentorName="Nihan Öztürk"
      mentorships={[]}
      programs={programs}
      regularMentorships={regularMentorships}
      startAt={startAt}
      isSaving={false}
      error={error}
      onClose={vi.fn()}
      onSubmit={onSubmit}
      durationMinutes={durationMinutes}
    />
  );
}

function previewed(overrides: Partial<MeetingPreview> = {}) {
  vi.mocked(postMeetingPreview).mockResolvedValue({
    teamCount: 1,
    callerBusy: false,
    otherMentors: [],
    ...overrides,
  });
}

const startAt = new Date("2026-09-18T11:00:00");

describe("CreateMeetingDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    previewed();
  });

  it("selects no team by itself, so nothing can be sent yet", () => {
    renderWithQueryClient(
      dialog([regular], {
        startAt,
        programs: [
          program({ id: "p1", startups: [{ id: "org-1", name: "Döngü" }] }),
        ],
      }),
    );

    for (const team of screen.getAllByRole("checkbox", {
      name: /Döngü|Orbit/,
    })) {
      expect(team).not.toBeChecked();
    }
    expect(screen.getByRole("button", { name: "Gönder" })).toBeDisabled();
  });

  it("shows how many teams it reaches and who is booked, and copies to no mentor unless picked", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    previewed({
      teamCount: 39,
      callerBusy: true,
      otherMentors: [
        { id: "m1", fullName: "Kemal Arslan", busy: true },
        { id: "m2", fullName: "Ece Toprak", busy: false },
      ],
    });
    renderWithQueryClient(dialog([regular], { startAt, onSubmit }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));

    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(
      await screen.findByText(
        "Bu görüşme 39 takıma gidecek. Başka mentor eklenmeyecek.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Göndermeden önce kontrol et" }),
    ).toHaveFocus();
    const kemal = screen.getByRole("checkbox", {
      name: "Kemal Arslan · bu saatte başka görüşmesi var",
    });
    expect(kemal).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Ece Toprak" }),
    ).not.toBeChecked();
    expect(
      screen.getByText("Bu saatte senin de başka bir görüşmen var."),
    ).toBeInTheDocument();
    expect(postMeetingPreview).toHaveBeenCalledWith({
      scheduledAt: startAt.toISOString(),
      durationMinutes: 30,
      recipients: [{ programId: undefined, organizationId: "org-9" }],
    });

    await user.click(screen.getByRole("checkbox", { name: "Ece Toprak" }));
    expect(
      screen.getByText(
        "Bu görüşme 39 takıma gidecek. Seçtiğin 1 mentorun takvimine de eklenecek.",
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Evet, gönder" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ copyToMentorIds: ["m2"] }),
    );
  });

  it("follows the role accent with a team picked and on the review, apart from the booked warnings", async () => {
    const user = userEvent.setup();
    previewed({
      callerBusy: true,
      otherMentors: [{ id: "m1", fullName: "Kemal Arslan", busy: true }],
    });
    renderWithQueryClient(dialog([regular], { startAt }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    expect(fixedOrangeClasses(screen.getByRole("dialog"))).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Gönder" }));
    await screen.findByRole("button", { name: "Evet, gönder" });

    expect(fixedOrangeClasses(screen.getByRole("dialog"))).toEqual([]);
    expect(
      screen.getByText("Bu saatte senin de başka bir görüşmen var."),
    ).toHaveClass("text-[#9e4400]");
  });

  it("sends once however fast the confirmation is pressed twice", async () => {
    const user = userEvent.setup();
    let finish = () => {};
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    renderWithQueryClient(dialog([regular], { startAt, onSubmit }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    const confirm = await screen.findByRole("button", { name: "Evet, gönder" });

    await user.dblClick(confirm);
    finish();

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("keeps a failed send on the review and starts the form clean after going back", async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithQueryClient(dialog([regular], { startAt }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    await screen.findByRole("button", { name: "Evet, gönder" });

    rerender(
      dialog([regular], { startAt, error: new Error("Kaydedilemedi.") }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Kaydedilemedi.");

    await user.click(screen.getByRole("button", { name: "Geri dön" }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Gönder" })).toHaveFocus(),
    );

    await user.click(screen.getByRole("button", { name: "Gönder" }));
    await screen.findByRole("button", { name: "Evet, gönder" });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("goes back to the filled form without sending", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithQueryClient(dialog([regular], { startAt, onSubmit }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    expect(
      await screen.findByText(/Bu görüşme 1 takıma gidecek\./),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Geri dön" }));

    expect(screen.getByRole("checkbox", { name: /Orbit/ })).toBeChecked();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends nothing when the check fails", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    vi.mocked(postMeetingPreview).mockRejectedValue(
      new Error("Bu programın mentorları arasında değilsin."),
    );
    renderWithQueryClient(dialog([regular], { startAt, onSubmit }));
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bu programın mentorları arasında değilsin.",
    );
    expect(
      screen.queryByRole("button", { name: "Evet, gönder" }),
    ).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("explains that a meeting needs someone to meet", () => {
    renderWithQueryClient(dialog());

    expect(
      screen.getByText(/kabul edilmiş bir mentorluk veya/),
    ).toBeInTheDocument();
  });

  it("reads in English, with the regular mentorship's rhythm", () => {
    renderWithQueryClient(<InLocale locale="en">{dialog([regular])}</InLocale>);

    expect(
      screen.getByRole("dialog", { name: "Create a meeting" }),
    ).toBeInTheDocument();
    expect(screen.getByText("My regular mentorships:")).toBeInTheDocument();
    expect(screen.getByText("2 days a week · Regular")).toBeInTheDocument();
    expect(screen.getByText("Next 7 days")).toBeInTheDocument();
    expect(
      screen.getByText("I want a transcript of this meeting"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("sends without a link when the field is left empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithQueryClient(
      dialog([regular], { startAt: new Date("2026-09-18T11:00:00"), onSubmit }),
    );

    expect(
      screen.getByLabelText(/Google Meet linki/),
    ).toHaveAccessibleDescription(/Menton bağlantıyı kendisi oluşturur/);
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    await user.click(
      await screen.findByRole("button", { name: "Evet, gönder" }),
    );

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ meetLink: undefined }),
    );
  });

  it("sends the mentor's own Meet link and refuses another address", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithQueryClient(
      dialog([regular], { startAt: new Date("2026-09-18T11:00:00"), onSubmit }),
    );
    const field = screen.getByLabelText(/Google Meet linki/);

    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.type(field, "https://example.com/oda");
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Geçerli bir Google Meet linki yapıştırın.",
    );
    expect(onSubmit).not.toHaveBeenCalled();
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription(/Geçerli bir Google Meet linki/);

    await user.clear(field);
    await user.type(field, "https://meet.google.com/abc-defg-hij");
    await user.click(screen.getByRole("button", { name: "Gönder" }));
    await user.click(
      await screen.findByRole("button", { name: "Evet, gönder" }),
    );
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        meetLink: "https://meet.google.com/abc-defg-hij",
      }),
    );
  });

  it("books the length it was opened with and shows it before sending", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithQueryClient(dialog([regular], { startAt, onSubmit }));

    expect(screen.getByRole("combobox", { name: "Süre" })).toHaveValue("30");
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(await screen.findByText("Süre: 30 dakika")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Evet, gönder" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ durationMinutes: 30 }),
    );
  });

  it("lets the mentor change the length before sending", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithQueryClient(
      dialog([regular], { startAt, onSubmit, durationMinutes: 20 }),
    );
    const length = screen.getByRole("combobox", { name: "Süre" });

    expect(
      within(length)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "20 dakika",
      "30 dakika",
      "45 dakika",
      "60 dakika",
      "90 dakika",
    ]);
    await user.selectOptions(length, "45");
    expect(
      within(length).getByRole("option", { name: "20 dakika" }),
    ).toBeInTheDocument();
    await user.selectOptions(length, "20");
    await user.selectOptions(length, "45");
    await user.click(screen.getByRole("checkbox", { name: /Orbit/ }));
    await user.click(screen.getByRole("button", { name: "Gönder" }));

    expect(await screen.findByText("Süre: 45 dakika")).toBeInTheDocument();
    expect(postMeetingPreview).toHaveBeenCalledWith(
      expect.objectContaining({ durationMinutes: 45 }),
    );
    await user.click(screen.getByRole("button", { name: "Evet, gönder" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ durationMinutes: 45 }),
    );
  });

  it("shows why a meeting could not be saved", () => {
    renderWithQueryClient(
      dialog([regular], { error: new Error("Tüm kayıt yerleri dolu.") }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tüm kayıt yerleri dolu.",
    );
  });
});
