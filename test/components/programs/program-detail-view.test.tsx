import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramDetailView } from "@/components/programs/program-detail-view";
import {
  ProgramMentorInvitedBy,
  ProgramMentorStatus,
  type ProgramDetail,
} from "@/interfaces/program";
import type { AppSession } from "@/interfaces/session";
import { getProgramDetail } from "@/lib/client/programs";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import { appSession } from "@test/fixtures/session";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

const mockIndividualProgram = vi.fn();

vi.mock("@/hooks/use-individual-program", () => ({
  useIndividualProgram: () => mockIndividualProgram(),
}));

beforeEach(() => {
  mockIndividualProgram.mockReturnValue({
    individual: false,
    isLoading: false,
  });
  mockSession.mockReturnValue(mentee);
});

vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "program-1" }),
}));

vi.mock("@/components/hoc/app-shell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

const mentee = appSession({ organizationId: "org-1" });
const mockSession = vi.fn<() => AppSession>();

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => mockSession(),
}));

vi.mock("@/lib/client/programs", () => ({
  getProgramDetail: vi.fn(),
}));

const detail: ProgramDetail = {
  id: "program-1",
  name: "METU Stars 2026",
  institution: null,
  coordinatorId: "coordinator-1",
  coordinatorName: "Elif Demir",
  createdAt: "2026-09-01T09:00:00Z",
  mentors: [
    {
      mentorId: "mentor-1",
      fullName: "Nihan Öztürk",
      email: null,
      status: ProgramMentorStatus.Accepted,
      invitedBy: ProgramMentorInvitedBy.Coordinator,
      createdAt: "2026-09-02T09:00:00Z",
    },
  ],
  startups: [
    {
      id: "org-1",
      name: "Atlas AI",
      members: [
        {
          id: "member-1",
          fullName: "Gamze Kozak",
          jobTitle: null,
          founder: true,
        },
      ],
    },
  ],
};

describe("ProgramDetailView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProgramDetail).mockResolvedValue(detail);
  });

  it("lists the program's coordinator, mentors and startups", async () => {
    renderWithQueryClient(<ProgramDetailView />);

    expect(
      await screen.findByRole("heading", { name: "METU Stars 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Koordinatör")).toBeInTheDocument();
    expect(screen.getByText("1 kişi")).toBeInTheDocument();
    expect(screen.getByText("Kurucu")).toBeInTheDocument();
  });

  it("names a program's institution with its logo, and nothing for ODTÜ Teknokent", async () => {
    vi.mocked(getProgramDetail).mockResolvedValue({
      ...detail,
      institution: adminInstitution({
        name: "Bilkent Cyberpark",
        logoPath: "/api/public/institutions/inst-1/logo?v=doc-1",
      }),
    });
    const { container, unmount } = renderWithQueryClient(<ProgramDetailView />);

    expect(
      await screen.findByText("Menton · Bilkent Cyberpark"),
    ).toBeInTheDocument();
    expect(container.querySelector("header img")).toHaveAttribute(
      "src",
      expect.stringContaining("/api/public/institutions/inst-1/logo?v=doc-1"),
    );
    unmount();

    vi.mocked(getProgramDetail).mockResolvedValue({
      ...detail,
      institution: odtuTeknokent,
    });
    const odtu = renderWithQueryClient(<ProgramDetailView />);
    await screen.findByRole("heading", { name: "METU Stars 2026" });
    expect(screen.queryByText(/Menton ·/)).not.toBeInTheDocument();
    expect(odtu.container.querySelector("header img")).toBeNull();
  });

  it("calls the program's teams participants for a student", async () => {
    mockIndividualProgram.mockReturnValue({
      individual: true,
      isLoading: false,
      programId: "program-1",
    });
    renderWithQueryClient(<ProgramDetailView />);

    expect(
      await screen.findByRole("heading", { name: "Katılımcılar" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Startuplar" }),
    ).not.toBeInTheDocument();
  });

  it("keeps Startuplar on another program than the student's own", async () => {
    mockIndividualProgram.mockReturnValue({
      individual: true,
      isLoading: false,
      programId: "program-2",
    });
    renderWithQueryClient(<ProgramDetailView />);

    expect(
      await screen.findByRole("heading", { name: "Startuplar" }),
    ).toBeInTheDocument();
  });

  it("links a mentee's teammates and the coordinator, not other teams' members", async () => {
    vi.mocked(getProgramDetail).mockResolvedValue({
      ...detail,
      startups: [
        ...detail.startups,
        {
          id: "org-2",
          name: "Başka Girişim",
          members: [
            {
              id: "member-2",
              fullName: "Deniz Yıldız",
              jobTitle: null,
              founder: false,
            },
          ],
        },
      ],
    });
    renderWithQueryClient(<ProgramDetailView />);

    expect(
      await screen.findByRole("link", { name: /Gamze Kozak/ }),
    ).toHaveAttribute("href", "/people/member-1");
    expect(screen.getByRole("link", { name: /Elif Demir/ })).toHaveAttribute(
      "href",
      "/people/coordinator-1",
    );
    expect(screen.getByText("Deniz Yıldız")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Deniz Yıldız/ }),
    ).not.toBeInTheDocument();
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <ProgramDetailView />
      </InLocale>,
    );

    expect(await screen.findByText("Coordinator")).toBeInTheDocument();
    expect(screen.getByText("My programs")).toBeInTheDocument();
    expect(screen.getByText("1 person")).toBeInTheDocument();
    expect(screen.getByText("Founder")).toBeInTheDocument();
  });
});
