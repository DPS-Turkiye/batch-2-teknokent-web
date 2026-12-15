import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InstitutionsView } from "@/components/admin/institutions-view";
import { InstitutionKind } from "@/interfaces/program-institution";
import { ClientApiError } from "@/lib/client/api";
import {
  createInstitution,
  deleteInstitution,
  getInstitutions,
  removeInstitutionLogo,
  updateInstitution,
  uploadInstitutionLogo,
} from "@/lib/client/program-institutions";
import {
  adminInstitution,
  odtuTeknokent,
} from "@test/fixtures/program-institution";
import { renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-institutions", () => ({
  createInstitution: vi.fn(),
  deleteInstitution: vi.fn(),
  getInstitutions: vi.fn(),
  removeInstitutionLogo: vi.fn(),
  updateInstitution: vi.fn(),
  uploadInstitutionLogo: vi.fn(),
}));

const bilkent = adminInstitution({
  id: "inst-1",
  name: "Bilkent Cyberpark",
  programCount: 0,
});
const hacettepe = adminInstitution({
  id: "inst-2",
  name: "Hacettepe Teknokent",
  kind: InstitutionKind.University,
  programCount: 3,
  logoPath: "/api/public/institutions/inst-2/logo?v=doc-2",
});

function show() {
  renderWithQueryClient(<InstitutionsView />);
  return userEvent.setup();
}

async function rowOf(name: string) {
  const row = (await screen.findByText(name)).closest("li");
  if (!row) throw new Error(`no row for ${name}`);
  return within(row);
}

describe("InstitutionsView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getInstitutions).mockResolvedValue([
      odtuTeknokent,
      bilkent,
      hacettepe,
    ]);
  });

  it("lists each institution with its kind, programs and logo", async () => {
    show();

    const odtu = await rowOf("ODTÜ Teknokent");
    expect(odtu.getByText("Varsayılan")).toBeInTheDocument();
    expect(odtu.getByText(/Teknopark · 12 program/)).toBeInTheDocument();
    expect(odtu.getByText("ODTÜ Teknokent silinemez.")).toBeInTheDocument();
    expect(odtu.queryByRole("button", { name: "Sil" })).not.toBeInTheDocument();

    const withPrograms = await rowOf("Hacettepe Teknokent");
    expect(
      withPrograms.getByText(/Üniversite · 3 program/),
    ).toBeInTheDocument();
    expect(
      withPrograms.getByText("Programları olan kurum silinemez."),
    ).toBeInTheDocument();
    expect(
      withPrograms.getByRole("img", { name: "Hacettepe Teknokent logosu" }),
    ).toHaveAttribute(
      "src",
      expect.stringContaining("/api/public/institutions/inst-2/logo?v=doc-2"),
    );

    const empty = await rowOf("Bilkent Cyberpark");
    expect(empty.getByText(/Program yok/)).toBeInTheDocument();
    expect(empty.getByRole("button", { name: "Sil" })).toBeInTheDocument();
  });

  it("says so when there is no institution", async () => {
    vi.mocked(getInstitutions).mockResolvedValue([]);
    show();

    expect(await screen.findByText("Henüz kurum yok.")).toBeInTheDocument();
  });

  it("adds an institution, then keeps the form open for its logo", async () => {
    const created = adminInstitution({ id: "inst-9", name: "Ar-Ge Merkezi" });
    vi.mocked(createInstitution).mockResolvedValue(created);
    vi.mocked(uploadInstitutionLogo).mockResolvedValue({
      ...created,
      logoPath: "/api/public/institutions/inst-9/logo?v=doc-9",
    });
    const user = show();
    await screen.findByText("Bilkent Cyberpark");

    await user.click(screen.getByRole("button", { name: "Kurum ekle" }));
    const dialog = within(screen.getByRole("dialog", { name: "Kurum ekle" }));
    expect(dialog.queryByText("Logo yükle")).not.toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Kaydet" })).toBeDisabled();

    await user.type(dialog.getByLabelText("Kurum adı"), "  Ar-Ge Merkezi ");
    await user.selectOptions(dialog.getByLabelText("Türü"), "INCUBATOR");
    await user.click(dialog.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(createInstitution).toHaveBeenCalledWith({
        name: "Ar-Ge Merkezi",
        kind: InstitutionKind.Incubator,
      }),
    );
    expect(
      await screen.findByText(
        "Ar-Ge Merkezi eklendi. Logosunu da yükleyebilirsin.",
      ),
    ).toBeInTheDocument();

    const logo = new File(["png"], "logo.png", { type: "image/png" });
    await user.upload(dialog.getByLabelText("Logo yükle"), logo);

    await waitFor(() =>
      expect(uploadInstitutionLogo).toHaveBeenCalledWith("inst-9", logo),
    );
    expect(
      await dialog.findByRole("img", { name: "Ar-Ge Merkezi logosu" }),
    ).toBeInTheDocument();
    expect(dialog.getByText("Logoyu değiştir")).toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: "Kurumu düzenle" }),
    ).toBeInTheDocument();
  });

  it("edits a just-added institution on the next save, then closes", async () => {
    const created = adminInstitution({ id: "inst-9", name: "Ar-Ge" });
    vi.mocked(createInstitution).mockResolvedValue(created);
    vi.mocked(updateInstitution).mockResolvedValue({
      ...created,
      name: "Ar-Ge Merkezi",
    });
    const user = show();
    await screen.findByText("Bilkent Cyberpark");

    await user.click(screen.getByRole("button", { name: "Kurum ekle" }));
    const dialog = within(screen.getByRole("dialog", { name: "Kurum ekle" }));
    await user.type(dialog.getByLabelText("Kurum adı"), "Ar-Ge");
    await user.click(dialog.getByRole("button", { name: "Kaydet" }));
    await screen.findByRole("dialog", { name: "Kurumu düzenle" });
    await user.type(dialog.getByLabelText("Kurum adı"), " Merkezi");
    await user.click(dialog.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(updateInstitution).toHaveBeenCalledWith("inst-9", {
        name: "Ar-Ge Merkezi",
        kind: InstitutionKind.Technopark,
      }),
    );
    expect(createInstitution).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("shows the backend's reason when a logo is refused", async () => {
    vi.mocked(uploadInstitutionLogo).mockRejectedValue(
      new ClientApiError("Logo okunamadı.", 400),
    );
    const user = show();
    await user.click(
      (await rowOf("Bilkent Cyberpark")).getByRole("button", {
        name: "Düzenle",
      }),
    );
    const dialog = within(
      screen.getByRole("dialog", { name: "Kurumu düzenle" }),
    );

    await user.upload(
      dialog.getByLabelText("Logo yükle"),
      new File(["png"], "logo.png", { type: "image/png" }),
    );

    expect(await screen.findByText("Logo okunamadı.")).toBeInTheDocument();
    expect(dialog.getByText("Logo yükle")).toBeInTheDocument();
  });

  it("says why the list could not be read", async () => {
    vi.mocked(getInstitutions).mockRejectedValue(
      new ClientApiError("Kurumlar okunamadı.", 500),
    );
    show();

    expect(await screen.findByText("Kurumlar okunamadı.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("refuses a logo the backend would refuse, before sending it", async () => {
    const user = show();
    await user.click(
      (await rowOf("Bilkent Cyberpark")).getByRole("button", {
        name: "Düzenle",
      }),
    );
    const dialog = within(
      screen.getByRole("dialog", { name: "Kurumu düzenle" }),
    );

    const big = new File(["x".repeat(2 * 1024 * 1024 + 1)], "logo.png", {
      type: "image/png",
    });
    await user.upload(dialog.getByLabelText("Logo yükle"), big);

    expect(await dialog.findByRole("alert")).toHaveTextContent(/2 MB/);
    expect(uploadInstitutionLogo).not.toHaveBeenCalled();
  });

  it("edits the name and kind, and removes the logo", async () => {
    vi.mocked(updateInstitution).mockResolvedValue({
      ...hacettepe,
      name: "Hacettepe Teknokent A.Ş.",
    });
    vi.mocked(removeInstitutionLogo).mockResolvedValue({
      ...hacettepe,
      logoPath: null,
    });
    const user = show();
    await user.click(
      (await rowOf("Hacettepe Teknokent")).getByRole("button", {
        name: "Düzenle",
      }),
    );
    const dialog = within(
      screen.getByRole("dialog", { name: "Kurumu düzenle" }),
    );
    expect(dialog.getByLabelText("Türü")).toHaveValue("UNIVERSITY");

    await user.click(dialog.getByRole("button", { name: "Logoyu kaldır" }));
    await waitFor(() =>
      expect(removeInstitutionLogo).toHaveBeenCalledWith("inst-2"),
    );
    expect(await dialog.findByText("Logo yükle")).toBeInTheDocument();

    await user.type(dialog.getByLabelText("Kurum adı"), " A.Ş.");
    await user.click(dialog.getByRole("button", { name: "Kaydet" }));

    await waitFor(() =>
      expect(updateInstitution).toHaveBeenCalledWith("inst-2", {
        name: "Hacettepe Teknokent A.Ş.",
        kind: InstitutionKind.University,
      }),
    );
    expect(
      await screen.findByText("Hacettepe Teknokent A.Ş. kaydedildi."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "Kurumu düzenle" }),
    ).not.toBeInTheDocument();
  });

  it("shows the backend's reason when saving fails", async () => {
    vi.mocked(createInstitution).mockRejectedValue(
      new ClientApiError("Bu adla bir kurum zaten var.", 409),
    );
    const user = show();
    await screen.findByText("Bilkent Cyberpark");

    await user.click(screen.getByRole("button", { name: "Kurum ekle" }));
    const dialog = within(screen.getByRole("dialog", { name: "Kurum ekle" }));
    await user.type(dialog.getByLabelText("Kurum adı"), "Bilkent Cyberpark");
    await user.click(dialog.getByRole("button", { name: "Kaydet" }));

    expect(
      await screen.findByText("Bu adla bir kurum zaten var."),
    ).toBeInTheDocument();
    expect(dialog.queryByText("Logo yükle")).not.toBeInTheDocument();
  });

  it("deletes an empty institution after a confirm, or keeps it on Vazgeç", async () => {
    vi.mocked(deleteInstitution).mockResolvedValue(undefined);
    const user = show();
    const row = await rowOf("Bilkent Cyberpark");

    await user.click(row.getByRole("button", { name: "Sil" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Kurumu sil" })).getByRole(
        "button",
        { name: "Vazgeç" },
      ),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deleteInstitution).not.toHaveBeenCalled();

    await user.click(row.getByRole("button", { name: "Sil" }));
    const confirm = within(screen.getByRole("dialog", { name: "Kurumu sil" }));
    expect(
      confirm.getByText("Bilkent Cyberpark silinsin mi? Bu geri alınamaz."),
    ).toBeInTheDocument();
    await user.click(confirm.getByRole("button", { name: "Sil" }));

    await waitFor(() =>
      expect(deleteInstitution).toHaveBeenCalledWith("inst-1"),
    );
    expect(
      await screen.findByText("Bilkent Cyberpark silindi."),
    ).toBeInTheDocument();
  });

  it("shows the backend's reason when a delete is refused", async () => {
    vi.mocked(deleteInstitution).mockRejectedValue(
      new ClientApiError("Bu kurumun programları var.", 409),
    );
    const user = show();
    await user.click(
      (await rowOf("Bilkent Cyberpark")).getByRole("button", { name: "Sil" }),
    );
    await user.click(
      within(screen.getByRole("dialog", { name: "Kurumu sil" })).getByRole(
        "button",
        { name: "Sil" },
      ),
    );

    expect(
      await screen.findByText("Bu kurumun programları var."),
    ).toBeInTheDocument();
  });
});
