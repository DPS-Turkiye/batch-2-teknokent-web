import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  WeekMaterialRemoveDialog,
  WeekMaterials,
} from "@/components/coordinator/week-materials";
import { weekMaterial } from "@test/fixtures/program-week-material";
import { weekMaterialsStub } from "@test/fixtures/week-materials";
import { InLocale } from "@test/test-utils";

const deck = weekMaterial({
  id: "deck",
  week: 2,
  filename: "Hafta 2 - Sunum.pptx",
  sizeBytes: 3 * 1024 * 1024,
  createdAt: "2026-12-02T09:00:00Z",
});

function renderBlock(props: Partial<Parameters<typeof WeekMaterials>[0]> = {}) {
  const materials =
    props.materials ??
    weekMaterialsStub({ materialsOf: (week) => (week === 2 ? [deck] : []) });
  render(
    <InLocale locale="tr">
      <WeekMaterials
        week={2}
        materials={materials}
        canEdit
        locked={false}
        {...props}
      />
    </InLocale>,
  );
  return materials;
}

describe("WeekMaterials", () => {
  it("lists the week's files with their size and date and downloads one", async () => {
    const materials = renderBlock();
    const list = screen.getByRole("list", { name: "Eğitim materyalleri" });

    expect(within(list).getByText("Hafta 2 - Sunum.pptx")).toBeInTheDocument();
    expect(within(list).getByText(/3 MB · 2 Aralık 2026/)).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Hafta 2 - Sunum.pptx dosyasını indir",
      }),
    );
    expect(materials.download).toHaveBeenCalledWith(deck);
  });

  it("says when a week has no files yet", () => {
    renderBlock({ week: 3 });

    expect(
      screen.getByText(/Bu haftaya henüz dosya eklenmedi/),
    ).toBeInTheDocument();
  });

  it("hands a picked file to the week", async () => {
    const materials = renderBlock();
    const file = new File(["%PDF"], "okuma.pdf", { type: "application/pdf" });

    await userEvent.upload(
      screen.getByLabelText("Dosya ekle: 2. hafta eğitim materyalleri"),
      file,
    );

    expect(materials.add).toHaveBeenCalledWith(2, file);
  });

  it("keeps adding off with the reason until the week is saved", () => {
    renderBlock({ canEdit: false });
    const input = screen.getByLabelText(
      "Dosya ekle: 2. hafta eğitim materyalleri",
    );

    expect(input).toBeDisabled();
    expect(input).toHaveAccessibleDescription(
      "Dosya eklemek için önce planı kaydet.",
    );
  });

  it("shows the running upload's progress and stops it on İptal", async () => {
    const materials = renderBlock({
      materials: weekMaterialsStub({ uploadingWeek: 2, uploadPercent: 40 }),
    });

    expect(
      screen.getByRole("progressbar", {
        name: "2. hafta dosya yükleme ilerlemesi",
      }),
    ).toHaveAttribute("value", "40");
    expect(screen.getByText("Yükleniyor… %40")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Dosya ekle: 2. hafta eğitim materyalleri"),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "İptal" }));
    expect(materials.cancelUpload).toHaveBeenCalled();
  });

  it("lets only one upload run: another week's add waits", () => {
    renderBlock({
      materials: weekMaterialsStub({ uploadingWeek: 5, uploadPercent: 10 }),
    });

    expect(
      screen.getByLabelText("Dosya ekle: 2. hafta eğitim materyalleri"),
    ).toBeDisabled();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("keeps only the downloads on a locked plan", () => {
    renderBlock({ locked: true });

    expect(
      screen.queryByLabelText("Dosya ekle: 2. hafta eğitim materyalleri"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /dosyasını kaldır/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /dosyasını indir/ }),
    ).toBeInTheDocument();
  });

  it("asks before removing a file", async () => {
    const materials = renderBlock();

    await userEvent.click(
      screen.getByRole("button", {
        name: "Hafta 2 - Sunum.pptx dosyasını kaldır",
      }),
    );

    expect(materials.askRemove).toHaveBeenCalledWith(deck);
  });

  it("shows load states", () => {
    renderBlock({ materials: weekMaterialsStub({ isLoading: true }) });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Materyaller yükleniyor…",
    );
  });

  it("shows a load failure", () => {
    renderBlock({ materials: weekMaterialsStub({ loadError: true }) });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Materyaller yüklenemedi.",
    );
  });
});

describe("WeekMaterialRemoveDialog", () => {
  it("renders nothing until a file is picked for removal", () => {
    render(
      <InLocale locale="tr">
        <WeekMaterialRemoveDialog materials={weekMaterialsStub()} />
      </InLocale>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("says the file is deleted for good and confirms or keeps it", async () => {
    const materials = weekMaterialsStub({ removing: deck });
    render(
      <InLocale locale="tr">
        <WeekMaterialRemoveDialog materials={materials} />
      </InLocale>,
    );
    const dialog = screen.getByRole("dialog", {
      name: "Dosya kaldırılsın mı?",
    });

    expect(dialog).toHaveTextContent(
      "“Hafta 2 - Sunum.pptx” 2. haftadan kalıcı olarak silinecek.",
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Kaldır" }),
    );
    expect(materials.confirmRemove).toHaveBeenCalled();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Vazgeç" }),
    );
    expect(materials.cancelRemove).toHaveBeenCalled();
  });

  it("disables both choices while removing", () => {
    render(
      <InLocale locale="tr">
        <WeekMaterialRemoveDialog
          materials={weekMaterialsStub({ removing: deck, isRemoving: true })}
        />
      </InLocale>,
    );
    expect(
      screen.getByRole("button", { name: "Kaldırılıyor…" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Vazgeç" })).toBeDisabled();
  });
});
