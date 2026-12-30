import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ProgramWeekCard } from "@/components/startup/program-week-card";
import { ClientApiError } from "@/lib/client/api";
import {
  downloadMyWeekMaterial,
  getMyWeekMaterials,
} from "@/lib/client/program-week-materials";
import { getProgramThisWeek } from "@/lib/client/program-weeks";
import {
  planSession,
  planWeek,
  specialDay,
  thisWeek,
} from "@test/fixtures/program-week";
import { weekMaterial } from "@test/fixtures/program-week-material";
import { InLocale, renderWithQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-weeks", () => ({
  getProgramThisWeek: vi.fn(),
}));
vi.mock("@/lib/client/program-week-materials", () => ({
  downloadMyWeekMaterial: vi.fn(),
  getMyWeekMaterials: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(getProgramThisWeek).mockReset().mockResolvedValue(thisWeek());
  vi.mocked(getMyWeekMaterials).mockReset().mockResolvedValue([]);
  vi.mocked(downloadMyWeekMaterial).mockReset().mockResolvedValue(undefined);
});

describe("ProgramWeekCard", () => {
  it("lists the running week's training materials and downloads one", async () => {
    const slides = weekMaterial({
      id: "slides",
      week: 2,
      filename: "Hafta 2 - Sunum.pptx",
    });
    vi.mocked(getMyWeekMaterials).mockResolvedValue([
      weekMaterial({ id: "earlier", week: 1, filename: "Hafta 1.pdf" }),
      slides,
    ]);
    renderWithQueryClient(<ProgramWeekCard />);

    const files = await screen.findByRole("list", {
      name: "Eğitim materyalleri",
    });
    expect(within(files).getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(
      within(files).getByRole("button", {
        name: "Hafta 2 - Sunum.pptx dosyasını indir",
      }),
    );
    expect(downloadMyWeekMaterial).toHaveBeenCalledWith(slides, null);
  });

  it("shows no materials heading for a week without files", async () => {
    renderWithQueryClient(<ProgramWeekCard />);

    await screen.findByRole("heading", { name: "Konular" });
    expect(screen.queryByText("Eğitim materyalleri")).toBeNull();
  });

  it("keeps the counter and days of a hidden week and says its plan is not shared yet", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({
        planHidden: true,
        plan: null,
        phases: [],
        specialDays: [specialDay({ date: "2026-10-14", title: "Bootcamp" })],
      }),
    );
    renderWithQueryClient(<ProgramWeekCard />);

    const card = await screen.findByRole("region", {
      name: "İŞKUR Gençlik Programı",
    });
    expect(within(card).getByText("Hafta 2 / 12")).toBeVisible();
    expect(
      within(card).getByText("Bu haftanın programı henüz paylaşılmadı."),
    ).toBeVisible();
    expect(within(card).getByText("Hafta 2 · 12 Eki – 18 Eki")).toBeVisible();
    expect(
      within(card).getByRole("list", { name: "Özel günler" }),
    ).toHaveTextContent("Bootcamp");
    expect(within(card).queryByText("Fikir doğrulama")).toBeNull();
    expect(within(card).queryByRole("heading", { name: "Konular" })).toBeNull();
  });

  it("shows the week number, phase, days and only this week's planned content", async () => {
    renderWithQueryClient(<ProgramWeekCard />);

    const card = await screen.findByRole("region", {
      name: "Kullanıcı görüşmeleri",
    });
    expect(within(card).getByText("Bu hafta")).toBeVisible();
    expect(within(card).getByText("Hafta 2 / 12")).toBeVisible();
    expect(
      within(card).getByText(/Hafta 2 · Fikir doğrulama · 12 Eki – 18 Eki/),
    ).toBeVisible();
    expect(
      within(card).getByRole("heading", { name: "Konular" }),
    ).toBeVisible();
    expect(within(card).getByText("Hedef kitle")).toBeVisible();
    expect(within(card).getByText("5 kullanıcıyla görüş")).toBeVisible();
    expect(within(card).getByText("Görüşme notları")).toBeVisible();
  });

  it("falls back to the phase and its expected output when the week has no plan", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(thisWeek({ plan: null }));
    renderWithQueryClient(<ProgramWeekCard />);

    expect(
      await screen.findByRole("heading", { name: "Fikir doğrulama" }),
    ).toBeVisible();
    expect(
      screen.getByText("Beklenen çıktı: Problem tanımı raporu"),
    ).toBeVisible();
  });

  it("says the coordinator hasn't added this week's syllabus when there is nothing for it", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({ plan: null, phases: [], hasSyllabus: false }),
    );
    renderWithQueryClient(<ProgramWeekCard />);

    expect(
      await screen.findByText(
        "Koordinatör henüz bu hafta için müfredat eklemedi.",
      ),
    ).toBeVisible();
  });

  it("says when the program starts and when it has ended", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({
        notStarted: true,
        week: null,
        weekStart: null,
        weekEnd: null,
        plan: null,
        phases: [],
      }),
    );
    const { unmount } = renderWithQueryClient(<ProgramWeekCard />);
    expect(
      await screen.findByText("Program 5 Ekim 2026 tarihinde başlıyor."),
    ).toBeVisible();
    unmount();

    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({ ended: true, week: null, plan: null, phases: [] }),
    );
    renderWithQueryClient(<ProgramWeekCard />);
    expect(await screen.findByText("Program tamamlandı.")).toBeVisible();
  });

  it("shows nothing to someone outside a program, and an error for anything else", async () => {
    vi.mocked(getProgramThisWeek).mockRejectedValue(
      new ClientApiError("Yok", 404),
    );
    const { unmount } = renderWithQueryClient(<ProgramWeekCard />);
    await vi.waitFor(() => expect(getProgramThisWeek).toHaveBeenCalled());
    await vi.waitFor(() => expect(screen.queryByText("Bu hafta")).toBeNull());
    unmount();

    vi.mocked(getProgramThisWeek).mockRejectedValue(
      new ClientApiError("Sunucu hatası", 500),
    );
    renderWithQueryClient(<ProgramWeekCard />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Bu haftanın planı yüklenemedi.",
    );
  });

  it("reads in English", async () => {
    renderWithQueryClient(
      <InLocale locale="en">
        <ProgramWeekCard />
      </InLocale>,
    );
    expect(await screen.findByText("To hand in")).toBeVisible();
    expect(screen.getByText("This week")).toBeVisible();
  });

  it("shows the week's dated sessions and a special day falling in it", async () => {
    vi.mocked(getProgramThisWeek).mockResolvedValue(
      thisWeek({
        plan: planWeek({ sessions: [planSession({ date: "2026-10-12" })] }),
        specialDays: [specialDay({ date: "2026-10-15", title: "Bootcamp" })],
      }),
    );
    renderWithQueryClient(<ProgramWeekCard />);

    expect(
      within(
        await screen.findByRole("list", { name: "Bu haftanın oturumları" }),
      ).getByText("Pzt 12 Eki · 18:00–20:00 · Online · Yapılandırılmış eğitim"),
    ).toBeVisible();
    const days = screen.getByRole("list", { name: "Özel günler" });
    expect(
      within(days).getByText("Per 15 Eki · 15:00 · KKM · Bootcamp"),
    ).toBeVisible();
    expect(within(days).getByText("Konuşmacı: Deniz Örnek")).toBeVisible();
  });
});
