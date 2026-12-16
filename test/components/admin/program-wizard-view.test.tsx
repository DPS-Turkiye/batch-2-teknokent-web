import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramWizardView } from "@/components/admin/program-wizard-view";
import { CoordinatorCandidateStatus } from "@/interfaces/admin-coordinator";
import { Edition } from "@/interfaces/edition";
import { ProgramType } from "@/interfaces/program";
import {
  getCoordinatorCandidate,
  searchCoordinators,
} from "@/lib/client/admin-coordinators";
import { createCoordinatorProgram } from "@/lib/client/coordinator-programs";
import {
  createInstitution,
  getInstitutions,
} from "@/lib/client/program-institutions";
import { pickerUser, settleSearch } from "@test/fixtures/coordinator-picker";
import { coordinatorProgramDetail } from "@test/fixtures/coordinator-programs";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import { renderWithQueryClient } from "@test/test-utils";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/admin/programs/new",
}));

vi.mock("@/lib/client/coordinator-programs", () => ({
  createCoordinatorProgram: vi.fn(),
}));
vi.mock("@/lib/client/program-institutions", () => ({
  createInstitution: vi.fn(),
  getInstitutions: vi.fn(),
}));
vi.mock("@/lib/client/admin-coordinators", () => ({
  searchCoordinators: vi.fn(),
  getCoordinatorCandidate: vi.fn(),
}));

const elif = {
  id: "coordinator-1",
  fullName: "Elif Demir",
  email: "elif@odtu.test",
};

const editionState = vi.hoisted(() => ({ current: "ODTU" }));

vi.mock("@/hooks/use-edition", () => ({
  useEdition: () => editionState.current,
}));

const bilkent = adminInstitution({ id: "inst-2", name: "Bilkent Cyberpark" });

/** Leaves the Kurum step on what it starts with: ODTÜ Teknokent. */
async function keepInstitution(clicker: ReturnType<typeof pickerUser>) {
  expect(
    await screen.findByRole("radio", { name: /ODTÜ Teknokent/ }),
  ).toBeChecked();
  await clicker.click(screen.getByRole("button", { name: /Devam/ }));
}

async function reachSummary(clicker: ReturnType<typeof pickerUser>) {
  await keepInstitution(clicker);
  await clicker.click(screen.getByRole("radio", { name: /Office Hours/ }));
  await clicker.click(screen.getByRole("button", { name: /Devam/ }));
  await clicker.type(screen.getByLabelText("Program adı"), "ODTÜ OH 2027");
  await clicker.click(screen.getByRole("button", { name: /Devam/ }));
  await clicker.type(screen.getByLabelText("Koordinatör e-postası"), "eli");
  await settleSearch();
  await clicker.click(
    await screen.findByRole("button", { name: "Elif Demir ekle" }),
  );
  await clicker.click(screen.getByRole("button", { name: /Devam/ }));
}

describe("admin Yeni Program Oluştur", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(searchCoordinators).mockResolvedValue([elif]);
    vi.mocked(getInstitutions).mockResolvedValue([odtuTeknokent, bilkent]);
    editionState.current = Edition.Odtu;
  });

  it("offers ODTÜ only peer mentoring and Office Hours", async () => {
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);
    await keepInstitution(clicker);

    expect(
      screen.getAllByRole("radio").map((radio) => radio.getAttribute("value")),
    ).toEqual([ProgramType.PeerMentoring, ProgramType.OfficeHours]);
    expect(
      screen.getByRole("radio", { name: /Office Hours/ }),
    ).not.toBeChecked();
    expect(screen.queryByText("Girişim Mentörlüğü")).not.toBeInTheDocument();
  });

  it("starts Teknokent on its only type, so the admin can go straight on", async () => {
    editionState.current = Edition.Teknokent;
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);
    await keepInstitution(clicker);

    expect(
      screen.getByRole("radio", { name: /Girişim Mentörlüğü/ }),
    ).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Program adı")).toBeInTheDocument();
    expect(screen.getByRole("listitem", { current: "step" })).toHaveTextContent(
      "Program bilgileri",
    );
  });

  it("saves a Teknokent draft on its only type with a coordinator picked by email", async () => {
    editionState.current = Edition.Teknokent;
    const detail = coordinatorProgramDetail();
    vi.mocked(createCoordinatorProgram).mockResolvedValue({
      ...detail,
      program: { ...detail.program, id: "new-tk" },
    });
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);

    await keepInstitution(clicker);
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    await clicker.type(screen.getByLabelText("Program adı"), "Teknokent 2027");
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    await clicker.type(screen.getByLabelText("Koordinatör e-postası"), "eli");
    await settleSearch();
    await clicker.click(
      await screen.findByRole("button", { name: "Elif Demir ekle" }),
    );
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    await clicker.click(
      screen.getByRole("button", { name: "Taslak olarak kaydet" }),
    );

    expect(createCoordinatorProgram).toHaveBeenCalledWith({
      institutionId: null,
      type: ProgramType.StartupMentoring,
      name: "Teknokent 2027",
      description: null,
      startDate: null,
      endDate: null,
      coordinatorIds: ["coordinator-1"],
      newCoordinators: [],
    });
  });

  it("walks type, details, coordinators and summary, then saves a draft", async () => {
    const detail = coordinatorProgramDetail();
    vi.mocked(createCoordinatorProgram).mockResolvedValue({
      ...detail,
      program: { ...detail.program, id: "new-1", name: "ODTÜ Akran 2027" },
    });
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);

    await keepInstitution(clicker);
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Bir program türü seç.",
    );
    await clicker.click(
      screen.getByRole("radio", { name: /Akran Mentörlüğü/ }),
    );
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    await clicker.type(
      screen.getByLabelText("Program adı"),
      "  ODTÜ Akran 2027 ",
    );
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    expect(screen.queryByText("Elif Demir")).not.toBeInTheDocument();
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "En az bir koordinatör ekle.",
    );
    await clicker.type(screen.getByLabelText("Koordinatör e-postası"), "eli");
    await settleSearch();
    await clicker.click(
      await screen.findByRole("button", { name: "Elif Demir ekle" }),
    );
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    expect(screen.getByText("Akran Mentörlüğü")).toBeInTheDocument();
    expect(screen.getByText("Belirtilmedi")).toBeInTheDocument();
    await clicker.click(
      screen.getByRole("button", { name: "Taslak olarak kaydet" }),
    );

    expect(createCoordinatorProgram).toHaveBeenCalledWith({
      institutionId: null,
      type: ProgramType.PeerMentoring,
      name: "ODTÜ Akran 2027",
      description: null,
      startDate: null,
      endDate: null,
      coordinatorIds: ["coordinator-1"],
      newCoordinators: [],
    });
    expect(push).toHaveBeenCalledWith("/admin/programs/new-1");
  });

  it("saves one draft however often the button is pressed", async () => {
    const detail = coordinatorProgramDetail();
    vi.mocked(createCoordinatorProgram).mockResolvedValue({
      ...detail,
      program: { ...detail.program, id: "new-2" },
    });
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);
    await reachSummary(clicker);

    const save = screen.getByRole("button", { name: "Taslak olarak kaydet" });
    await clicker.dblClick(save);

    expect(createCoordinatorProgram).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("button", { name: "Kaydediliyor…" }),
    ).toBeDisabled();
  });

  it("drops a failed save's message once the admin goes back, and saves again", async () => {
    vi.mocked(createCoordinatorProgram).mockRejectedValueOnce(
      new Error("Aynı adda bir program var."),
    );
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);
    await reachSummary(clicker);

    await clicker.click(
      screen.getByRole("button", { name: "Taslak olarak kaydet" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Aynı adda bir program var.",
    );
    await clicker.click(screen.getByRole("button", { name: "Geri" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    await clicker.click(
      screen.getByRole("button", { name: "Taslak olarak kaydet" }),
    );
    expect(createCoordinatorProgram).toHaveBeenCalledTimes(2);
  });

  it("invites an e-mail with no account and sends it with the program", async () => {
    vi.mocked(searchCoordinators).mockResolvedValue([]);
    vi.mocked(getCoordinatorCandidate).mockResolvedValue({
      email: "yeni@odtu.test",
      status: CoordinatorCandidateStatus.New,
      userId: null,
      fullName: null,
      role: null,
    });
    const detail = coordinatorProgramDetail();
    vi.mocked(createCoordinatorProgram).mockResolvedValue(detail);
    const clicker = pickerUser();
    renderWithQueryClient(<ProgramWizardView />);
    await keepInstitution(clicker);
    await clicker.click(screen.getByRole("radio", { name: /Office Hours/ }));
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    await clicker.type(screen.getByLabelText("Program adı"), "ODTÜ OH 2027");
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    await clicker.type(
      screen.getByLabelText("Koordinatör e-postası"),
      "yeni@odtu.test",
    );
    await settleSearch();
    await clicker.type(await screen.findByLabelText("Ad soyad"), "Yeni Kişi");
    await clicker.click(screen.getByRole("button", { name: "Davet et" }));
    await clicker.click(screen.getByRole("button", { name: /Devam/ }));

    expect(screen.getByText("Davet edilecek")).toBeInTheDocument();
    await clicker.click(
      screen.getByRole("button", { name: "Taslak olarak kaydet" }),
    );
    expect(createCoordinatorProgram).toHaveBeenCalledWith({
      institutionId: null,
      type: ProgramType.OfficeHours,
      name: "ODTÜ OH 2027",
      description: null,
      startDate: null,
      endDate: null,
      coordinatorIds: [],
      newCoordinators: [{ fullName: "Yeni Kişi", email: "yeni@odtu.test" }],
    });
  });

  describe("Kurum", () => {
    async function finishTeknokentDraft(
      clicker: ReturnType<typeof pickerUser>,
    ) {
      await clicker.click(screen.getByRole("button", { name: /Devam/ }));
      await clicker.click(screen.getByRole("button", { name: /Devam/ }));
      await clicker.type(screen.getByLabelText("Program adı"), "Siber 2027");
      await clicker.click(screen.getByRole("button", { name: /Devam/ }));
      await clicker.type(screen.getByLabelText("Koordinatör e-postası"), "eli");
      await settleSearch();
      await clicker.click(
        await screen.findByRole("button", { name: "Elif Demir ekle" }),
      );
      await clicker.click(screen.getByRole("button", { name: /Devam/ }));
    }

    beforeEach(() => {
      editionState.current = Edition.Teknokent;
      vi.mocked(createCoordinatorProgram).mockResolvedValue(
        coordinatorProgramDetail(),
      );
    });

    it("puts the program under the institution the admin picks", async () => {
      const clicker = pickerUser();
      renderWithQueryClient(<ProgramWizardView />);

      expect(
        (await screen.findAllByRole("radio")).map((radio) =>
          radio.getAttribute("value"),
        ),
      ).toEqual([odtuTeknokent.id, "inst-2"]);
      await clicker.click(
        screen.getByRole("radio", { name: /Bilkent Cyberpark/ }),
      );
      await finishTeknokentDraft(clicker);

      expect(screen.getByText("Bilkent Cyberpark")).toBeInTheDocument();
      await clicker.click(
        screen.getByRole("button", { name: "Taslak olarak kaydet" }),
      );
      expect(createCoordinatorProgram).toHaveBeenCalledWith(
        expect.objectContaining({
          institutionId: "inst-2",
          name: "Siber 2027",
        }),
      );
    });

    it("names ODTÜ Teknokent in the summary when the admin keeps it", async () => {
      const clicker = pickerUser();
      renderWithQueryClient(<ProgramWizardView />);
      await screen.findByRole("radio", { name: /ODTÜ Teknokent/ });

      await finishTeknokentDraft(clicker);

      expect(screen.getByText("ODTÜ Teknokent")).toBeInTheDocument();
    });

    it("adds a new institution on the spot and picks it", async () => {
      const added = adminInstitution({ id: "inst-7", name: "Ar-Ge Merkezi" });
      vi.mocked(createInstitution).mockImplementation(() => {
        vi.mocked(getInstitutions).mockResolvedValue([
          odtuTeknokent,
          bilkent,
          added,
        ]);
        return Promise.resolve(added);
      });
      const clicker = pickerUser();
      renderWithQueryClient(<ProgramWizardView />);
      await screen.findByRole("radio", { name: /ODTÜ Teknokent/ });

      await clicker.click(
        screen.getByRole("button", { name: "Yeni kurum ekle" }),
      );
      const dialog = within(screen.getByRole("dialog", { name: "Kurum ekle" }));
      await clicker.type(dialog.getByLabelText("Kurum adı"), "Ar-Ge Merkezi");
      await clicker.click(dialog.getByRole("button", { name: "Kaydet" }));
      await screen.findByRole("dialog", { name: "Kurumu düzenle" });
      await clicker.click(dialog.getByRole("button", { name: "Kapat" }));

      expect(
        await screen.findByRole("radio", { name: /Ar-Ge Merkezi/ }),
      ).toBeChecked();
      await finishTeknokentDraft(clicker);
      await clicker.click(
        screen.getByRole("button", { name: "Taslak olarak kaydet" }),
      );
      expect(createCoordinatorProgram).toHaveBeenCalledWith(
        expect.objectContaining({ institutionId: "inst-7" }),
      );
    });

    it("names and sends an institution added while the list cannot be read", async () => {
      vi.mocked(getInstitutions).mockRejectedValue(new Error("down"));
      const added = adminInstitution({ id: "inst-8", name: "Ar-Ge Merkezi" });
      vi.mocked(createInstitution).mockResolvedValue(added);
      const clicker = pickerUser();
      renderWithQueryClient(<ProgramWizardView />);
      await screen.findByText(
        "Kurumlar okunamadı; program ODTÜ Teknokent altında açılır.",
      );

      await clicker.click(
        screen.getByRole("button", { name: "Yeni kurum ekle" }),
      );
      const dialog = within(screen.getByRole("dialog", { name: "Kurum ekle" }));
      await clicker.type(dialog.getByLabelText("Kurum adı"), "Ar-Ge Merkezi");
      await clicker.click(dialog.getByRole("button", { name: "Kaydet" }));
      await screen.findByRole("dialog", { name: "Kurumu düzenle" });
      await clicker.click(dialog.getByRole("button", { name: "Kapat" }));
      await finishTeknokentDraft(clicker);

      expect(screen.getByText("Ar-Ge Merkezi")).toBeInTheDocument();
      await clicker.click(
        screen.getByRole("button", { name: "Taslak olarak kaydet" }),
      );
      expect(createCoordinatorProgram).toHaveBeenCalledWith(
        expect.objectContaining({ institutionId: "inst-8" }),
      );
    });

    it("still opens the program under ODTÜ Teknokent when the list cannot be read", async () => {
      vi.mocked(getInstitutions).mockRejectedValue(new Error("down"));
      const clicker = pickerUser();
      renderWithQueryClient(<ProgramWizardView />);

      expect(
        await screen.findByText(
          "Kurumlar okunamadı; program ODTÜ Teknokent altında açılır.",
        ),
      ).toBeInTheDocument();
      await finishTeknokentDraft(clicker);
      expect(screen.getByText("ODTÜ Teknokent")).toBeInTheDocument();
      await clicker.click(
        screen.getByRole("button", { name: "Taslak olarak kaydet" }),
      );
      expect(createCoordinatorProgram).toHaveBeenCalledWith(
        expect.objectContaining({ institutionId: null }),
      );
    });
  });
});
