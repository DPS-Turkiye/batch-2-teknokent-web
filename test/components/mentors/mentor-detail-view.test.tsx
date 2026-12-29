import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MentorDetailView } from "@/components/mentors/mentor-detail-view";
import { useMentorshipRequests } from "@/hooks/use-mentorship-requests";
import { MeetingStatus, type MeetingItem } from "@/interfaces/meeting";
import {
  MentorRequestBlock,
  type MentorAvailabilitySlot,
  type MentorProfile,
} from "@/interfaces/mentor";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { UserRole } from "@/interfaces/session";
import { ClientApiError } from "@/lib/client/api";
import { getMeetings } from "@/lib/client/meetings";
import { bookMentorSlot } from "@/lib/client/mentors";
import { submitMentorshipRequest } from "@/lib/mentorship-requests";
import { menteeRequestFixture } from "@test/fixtures/mentee-home";
import { mentorProfile } from "@test/fixtures/mentors";
import { successQuery } from "@test/mocks/query-results";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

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

vi.mock("@/lib/mentorship-requests", () => ({
  submitMentorshipRequest: vi.fn(),
}));

vi.mock("@/hooks/use-mentorship-requests", () => ({
  useMentorshipRequests: vi.fn(),
}));

vi.mock("@/lib/client/meetings", () => ({
  getMeetings: vi.fn(),
}));

vi.mock("@/lib/client/mentors", () => ({
  bookMentorSlot: vi.fn(),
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

describe("MentorDetailView", () => {
  it("reads in English", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));
    renderWithQueryClient(
      <InLocale locale="en">
        <MentorDetailView mentor={mentorProfile} slots={[]} startup={startup} />
      </InLocale>,
    );

    expect(
      screen.getByText("Why was this mentor suggested to you?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "No times to pick right now. You can still send a mentorship request.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send a mentorship request" }),
    ).toBeInTheDocument();
  });

  it("shows a mentor from another program without the request, and says how to ask", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));
    renderWithQueryClient(
      <MentorDetailView
        mentor={mentorProfile}
        slots={[]}
        startup={startup}
        viewOnlyPrograms={["Sude Hızlandırma"]}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Mentorluk talebi gönder" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("Sude Hızlandırma");
    expect(
      screen.getByRole("link", { name: "Mentor Havuzu'na git" }),
    ).toHaveAttribute("href", "/mentorships?tab=mentor-pool");
  });

  it("shows a student mentor's studies, and no such card for other mentors", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));
    const { unmount } = renderWithQueryClient(
      <MentorDetailView
        mentor={{
          ...mentorProfile,
          studentProfile: {
            department: "Bilgisayar Mühendisliği",
            studyYear: "4. sınıf",
            strongCourses: ["CENG 140", "MATH 119"],
            projects: ["Kampüs etkinlik uygulaması"],
            erasmus: "TU Delft, 2025 güz",
          },
        }}
        slots={[]}
        startup={startup}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Öğrenim" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bilgisayar Mühendisliği")).toBeInTheDocument();
    expect(screen.getByText("CENG 140, MATH 119")).toBeInTheDocument();
    expect(screen.getByText("Kampüs etkinlik uygulaması")).toBeInTheDocument();
    expect(screen.getByText("TU Delft, 2025 güz")).toBeInTheDocument();
    unmount();

    renderWithQueryClient(
      <MentorDetailView mentor={mentorProfile} slots={[]} startup={startup} />,
    );
    expect(screen.queryByRole("heading", { name: "Öğrenim" })).toBeNull();
  });

  it("opens the Figma mentorship request dialog from the profile CTA", async () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));
    const user = userEvent.setup();
    const slotDate = new Date();
    slotDate.setDate(slotDate.getDate() + 1);
    slotDate.setHours(10, 0, 0, 0);
    renderWithQueryClient(
      <MentorDetailView
        mentor={mentorProfile}
        slots={[
          {
            id: "slot-1",
            startsAt: slotDate.toISOString(),
            durationMinutes: 45,
            booked: false,
          },
        ]}
        startup={startup}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Dr. Kemal Arslan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bu mentor neden sana önerildi?"),
    ).toBeInTheDocument();
    expect(screen.getByText("Uygunluk")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Kemal ile çalışmak ister misin?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Mentorluk talebi gönder" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Mentorluk talebi oluştur"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Mentörlere dön")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mesaj gönder" })).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: "Mentorluk talebi gönder" }),
    );

    expect(
      screen.getByRole("heading", {
        name: "Dr. Kemal Arslan ile mentorluk planla",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Nerede takıldık?")).toBeInTheDocument();
    expect(screen.getByLabelText("1. tercih günü")).toBeInTheDocument();
    expect(screen.getByLabelText("1. tercih saati")).toBeInTheDocument();
    expect(submitMentorshipRequest).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("opens the chat with the mentor from the first request on", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(
      successQuery([
        menteeRequestFixture({
          id: "request-pending",
          requesterId: "user-1",
          mentorId: mentorProfile.id,
          status: MentorshipRequestStatus.Pending,
        }),
      ]),
    );

    renderWithQueryClient(
      <MentorDetailView mentor={mentorProfile} slots={[]} startup={startup} />,
    );

    expect(screen.getByRole("link", { name: "Mesaj gönder" })).toHaveAttribute(
      "href",
      "/messages?request=request-pending",
    );
  });

  it("shows mentee load, stats, programs and past roles when the backend sends them", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));

    renderWithQueryClient(
      <MentorDetailView
        mentor={{
          ...mentorProfile,
          menteeCapacity: 6,
          activeMenteeCount: 4,
          completedMentorshipCount: 28,
          programNames: ["METU Stars"],
          experiences: [
            {
              title: "Head of Product Design",
              organization: "Looply",
              period: "2022–2026",
              summary: "B2B SaaS",
            },
          ],
        }}
        slots={[]}
        startup={startup}
      />,
    );

    expect(screen.getByText("4 / 6")).toBeInTheDocument();
    expect(screen.getByText("28")).toBeInTheDocument();
    expect(screen.getByText("tamamlanan mentorluk")).toBeInTheDocument();
    expect(screen.getByText("Program · METU Stars")).toBeInTheDocument();
    expect(
      screen.getByText("Head of Product Design · Looply"),
    ).toBeInTheDocument();
    expect(screen.getByText("2022–2026 · B2B SaaS")).toBeInTheDocument();
    expect(screen.queryByText("Bu hafta müsait")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Eğitim" }),
    ).not.toBeInTheDocument();
  });

  it("lists the mentor's schools apart from the experience", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));

    renderWithQueryClient(
      <MentorDetailView
        mentor={{
          ...mentorProfile,
          educations: [
            {
              school: "ODTÜ",
              degree: "Lisans, Bilgisayar Mühendisliği",
              period: "2022 – 2026",
            },
            { school: "TU Delft", degree: null, period: null },
          ],
        }}
        slots={[]}
        startup={startup}
      />,
    );

    expect(screen.getByRole("heading", { name: "Eğitim" })).toBeInTheDocument();
    expect(
      screen.getByText("ODTÜ · Lisans, Bilgisayar Mühendisliği · 2022 – 2026"),
    ).toBeInTheDocument();
    expect(screen.getByText("TU Delft")).toBeInTheDocument();
  });

  it("falls back to the title and availability when there are no stats", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));

    renderWithQueryClient(
      <MentorDetailView mentor={mentorProfile} slots={[]} startup={startup} />,
    );

    expect(screen.getByText("Bu hafta müsait")).toBeInTheDocument();
    expect(screen.queryByText("tamamlanan mentorluk")).not.toBeInTheDocument();
    expect(
      screen.getAllByText("Ürün & Araştırma Direktörü · Trendyol"),
    ).not.toHaveLength(0);
  });

  it("shows a full mentor's profile without a way to ask them", () => {
    vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));

    renderWithQueryClient(
      <MentorDetailView
        mentor={{ ...mentorProfile, requestBlock: MentorRequestBlock.Full }}
        slots={[]}
        startup={startup}
      />,
    );

    expect(
      screen.getByRole("heading", { name: mentorProfile.fullName }),
    ).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(
      "yeni bir girişimden talep alamıyor",
    );
    expect(
      screen.queryByRole("button", { name: "Mentorluk talebi gönder" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/talebi gönderebilirsin/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Diğer mentorlara bak" }),
    ).toHaveAttribute("href", "/mentorships?tab=mentor-pool");
  });

  describe("instant booking", () => {
    const HOUR = 60 * 60 * 1000;
    const instantMentor: MentorProfile = {
      ...mentorProfile,
      instantBooking: true,
    };

    function slotIn(hours: number, id: string): MentorAvailabilitySlot {
      const startsAt = new Date(Date.now() + hours * HOUR);
      startsAt.setMinutes(0, 0, 0);
      return {
        id,
        startsAt: startsAt.toISOString(),
        durationMinutes: 45,
        booked: false,
      };
    }

    function bookedMeeting(slot: MentorAvailabilitySlot): MeetingItem {
      return {
        id: "meeting-1",
        organizationId: "org-1",
        mentorId: mentorProfile.id,
        mentorName: mentorProfile.fullName,
        scheduledAt: slot.startsAt,
        durationMinutes: 45,
        agenda: "Ürün ve ürün yönetimi",
        status: MeetingStatus.Scheduled,
        instantBooking: true,
        bookingNote: "Sunum taslağımıza bakar mısınız?",
      };
    }

    function renderView(
      slots: MentorAvailabilitySlot[],
      mentor = instantMentor,
    ) {
      vi.mocked(useMentorshipRequests).mockReturnValue(successQuery([]));
      return renderWithQueryClient(
        <MentorDetailView mentor={mentor} slots={slots} startup={startup} />,
      );
    }

    beforeEach(() => {
      vi.mocked(getMeetings).mockReset().mockResolvedValue([]);
      vi.mocked(bookMentorSlot).mockReset();
    });

    it("books a time two days ahead with a topic and a note, and confirms it at once", async () => {
      const user = userEvent.setup();
      const slot = slotIn(48, "slot-48");
      vi.mocked(bookMentorSlot).mockResolvedValue(bookedMeeting(slot));
      renderView([slot]);

      expect(
        await screen.findByText(/doğrudan rezervasyon yapabilirsin/),
      ).toBeInTheDocument();
      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      const confirm = screen.getByRole("button", {
        name: "Rezervasyonu onayla",
      });
      expect(confirm).toBeDisabled();

      await user.click(screen.getByRole("button", { name: "Ürün" }));
      await user.type(
        screen.getByLabelText("Mentora kısa not"),
        "Sunum taslağımıza bakar mısınız?",
      );
      await user.click(confirm);

      expect(bookMentorSlot).toHaveBeenCalledWith(mentorProfile.id, {
        slotId: "slot-48",
        topic: "Ürün ve ürün yönetimi",
        note: "Sunum taslağımıza bakar mısınız?",
      });
      expect(
        await screen.findByRole("heading", { name: "Görüşmen onaylandı" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: "Görüşmelerime git" }),
      ).toHaveAttribute("href", "/mentorships?tab=active");
    });

    it("sends the startup's own words for another topic", async () => {
      const user = userEvent.setup();
      const slot = slotIn(72, "slot-72");
      vi.mocked(bookMentorSlot).mockResolvedValue(bookedMeeting(slot));
      renderView([slot]);

      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      await user.click(screen.getByRole("button", { name: "Başka bir konu" }));
      await user.type(screen.getByLabelText("Mentora kısa not"), "Kısa not");
      expect(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      ).toBeDisabled();
      await user.type(
        screen.getByRole("textbox", { name: "Konuyu birkaç kelimeyle yaz" }),
        "  Fiyatlandırma  ",
      );
      await user.click(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      );

      expect(bookMentorSlot).toHaveBeenCalledWith(mentorProfile.id, {
        slotId: "slot-72",
        topic: "Fiyatlandırma",
        note: "Kısa not",
      });
    });

    it("moves focus to the confirmation and starts the next booking from a clean form", async () => {
      const user = userEvent.setup();
      const slot = slotIn(48, "slot-48");
      vi.mocked(bookMentorSlot).mockResolvedValue(bookedMeeting(slot));
      renderView([slot]);

      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      await user.type(screen.getByLabelText("Mentora kısa not"), "İlk not");
      await user.click(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      );

      await screen.findByRole("heading", { name: "Görüşmen onaylandı" });
      expect(screen.getByRole("dialog")).toContainElement(
        document.activeElement as HTMLElement,
      );
      await user.click(screen.getByRole("button", { name: "Kapat" }));
      vi.mocked(getMeetings).mockResolvedValue([]);
      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      expect(screen.getByLabelText("Mentora kısa not")).toHaveValue("");
    });

    it("cannot be closed while the booking is on its way", async () => {
      const user = userEvent.setup();
      const slot = slotIn(48, "slot-48");
      let answer: (meeting: MeetingItem) => void = () => {};
      vi.mocked(bookMentorSlot).mockReturnValue(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
      renderView([slot]);

      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      await user.type(screen.getByLabelText("Mentora kısa not"), "Not");
      await user.click(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      );
      await user.click(screen.getByRole("button", { name: "Vazgeç" }));
      await user.keyboard("{Escape}");

      expect(screen.getByRole("dialog")).toBeInTheDocument();
      answer(bookedMeeting(slot));
      expect(
        await screen.findByRole("heading", { name: "Görüşmen onaylandı" }),
      ).toBeInTheDocument();
    });

    it("offers no time until it knows whether the startup already holds a booking", async () => {
      vi.mocked(getMeetings).mockReturnValue(new Promise(() => {}));
      renderView([slotIn(48, "slot-48")]);

      expect(
        await screen.findByText(/doğrudan rezervasyon yapabilirsin/),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /için rezervasyon yap$/ }),
      ).not.toBeInTheDocument();
    });

    it("explains in its own words when the mentor turned booking off meanwhile", async () => {
      const user = userEvent.setup();
      vi.mocked(bookMentorSlot).mockRejectedValue(
        new ClientApiError("Conflict", 409, "INSTANT_BOOKING_OFF"),
      );
      renderView([slotIn(48, "slot-48")]);

      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      await user.type(screen.getByLabelText("Mentora kısa not"), "Not");
      await user.click(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Bu mentor doğrudan rezervasyonu az önce kapattı.",
      );
    });

    it("does not offer a time less than a day away", async () => {
      renderView([slotIn(5, "slot-5"), slotIn(48, "slot-48")]);

      expect(
        await screen.findAllByRole("button", { name: /için rezervasyon yap$/ }),
      ).toHaveLength(1);
    });

    it("shows the booking the startup already holds with the mentor and offers no other", async () => {
      const held = bookedMeeting(slotIn(30, "held"));
      vi.mocked(getMeetings).mockResolvedValue([held]);
      renderView([slotIn(48, "slot-48")]);

      expect(await screen.findByRole("note")).toHaveTextContent("Bu mentorla");
      expect(
        screen.queryByRole("button", { name: /için rezervasyon yap$/ }),
      ).not.toBeInTheDocument();
    });

    it("keeps the form open with the backend's reason when a booking is refused", async () => {
      const user = userEvent.setup();
      vi.mocked(bookMentorSlot).mockRejectedValue(
        new ClientApiError(
          "Bu mentorla zaten yaklaşan bir rezervasyonun var.",
          409,
          "INSTANT_BOOKING_HELD",
        ),
      );
      renderView([slotIn(48, "slot-48")]);

      await user.click(
        await screen.findByRole("button", { name: /için rezervasyon yap$/ }),
      );
      await user.type(screen.getByLabelText("Mentora kısa not"), "Not");
      await user.click(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "zaten yaklaşan bir rezervasyonun var",
      );
      expect(
        screen.getByRole("button", { name: "Rezervasyonu onayla" }),
      ).toBeInTheDocument();
    });

    it("offers no booking from a mentor who turned it off, paused or is full", async () => {
      renderView([slotIn(48, "slot-48")], mentorProfile);
      expect(
        screen.queryByRole("button", { name: /için rezervasyon yap$/ }),
      ).not.toBeInTheDocument();

      renderView([slotIn(48, "slot-49")], {
        ...instantMentor,
        requestBlock: MentorRequestBlock.Paused,
      });
      expect(
        screen.queryByRole("button", { name: /için rezervasyon yap$/ }),
      ).not.toBeInTheDocument();
      expect(getMeetings).not.toHaveBeenCalled();
    });
  });
});
