import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/common/toaster";
import {
  programWeekMaterialsQueryKey,
  useProgramWeekMaterials,
} from "@/hooks/use-program-week-materials";
import type { ProgramWeekMaterial } from "@/interfaces/program-week-material";
import { ClientApiError } from "@/lib/client/api";
import { uploadCanceledError } from "@/lib/client/documents";
import {
  deleteProgramWeekMaterial,
  downloadProgramWeekMaterial,
  getProgramWeekMaterials,
  uploadProgramWeekMaterial,
} from "@/lib/client/program-week-materials";
import { weekMaterial } from "@test/fixtures/program-week-material";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-week-materials", () => ({
  deleteProgramWeekMaterial: vi.fn(),
  downloadProgramWeekMaterial: vi.fn(),
  getProgramWeekMaterials: vi.fn(),
  uploadProgramWeekMaterial: vi.fn(),
}));

let createdClient = createTestQueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createdClient}>
      <>
        {children}
        <Toaster />
      </>
    </QueryClientProvider>
  );
}

const reading = weekMaterial({ id: "reading", week: 1, filename: "okuma.pdf" });
const pdf = () => new File(["%PDF"], "sunum.pdf", { type: "application/pdf" });

async function loaded() {
  const rendered = renderHook(() => useProgramWeekMaterials("program-1"), {
    wrapper,
  });
  await waitFor(() => expect(rendered.result.current.isLoading).toBe(false));
  return rendered;
}

beforeEach(() => {
  createdClient = createTestQueryClient();
  vi.mocked(getProgramWeekMaterials).mockReset().mockResolvedValue([reading]);
  vi.mocked(uploadProgramWeekMaterial).mockReset();
  vi.mocked(deleteProgramWeekMaterial).mockReset();
  vi.mocked(downloadProgramWeekMaterial).mockReset();
});

describe("useProgramWeekMaterials", () => {
  it("gives each week its own files", async () => {
    const { result } = await loaded();

    expect(getProgramWeekMaterials).toHaveBeenCalledWith("program-1");
    expect(result.current.materialsOf(1)).toEqual([reading]);
    expect(result.current.materialsOf(2)).toEqual([]);
  });

  it("adds a file to its week with progress, then lists it", async () => {
    let report: (sent: number) => void = () => undefined;
    let finish: (added: ProgramWeekMaterial) => void = () => undefined;
    vi.mocked(uploadProgramWeekMaterial).mockImplementation(
      (_program, _week, _file, { onProgress }) => {
        report = onProgress ?? report;
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
    );
    const { result } = await loaded();
    const file = pdf();

    act(() => result.current.add(2, file));
    await waitFor(() => expect(result.current.uploadingWeek).toBe(2));
    expect(uploadProgramWeekMaterial).toHaveBeenCalledWith(
      "program-1",
      2,
      file,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    act(() => report(0.426));
    expect(result.current.uploadPercent).toBe(43);

    const added = weekMaterial({ id: "deck", week: 2 });
    act(() => finish(added));

    expect(await screen.findByText("Dosya eklendi.")).toBeInTheDocument();
    expect(result.current.materialsOf(2)).toEqual([added]);
    expect(result.current.uploadingWeek).toBeNull();
    expect(result.current.uploadPercent).toBeNull();
  });

  it("lists a file once when a refetch already brought it in", async () => {
    const added = weekMaterial({ id: "deck", week: 2 });
    let finish: (material: ProgramWeekMaterial) => void = () => undefined;
    vi.mocked(uploadProgramWeekMaterial).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = await loaded();
    act(() => result.current.add(2, pdf()));
    await waitFor(() => expect(result.current.uploadingWeek).toBe(2));
    vi.mocked(getProgramWeekMaterials).mockResolvedValue([reading, added]);
    await act(() =>
      createdClient.invalidateQueries({
        queryKey: programWeekMaterialsQueryKey("program-1"),
      }),
    );

    act(() => finish(added));

    expect(await screen.findByText("Dosya eklendi.")).toBeInTheDocument();
    expect(result.current.materialsOf(2)).toEqual([added]);
  });

  it("runs one upload at a time", async () => {
    vi.mocked(uploadProgramWeekMaterial).mockImplementation(
      () =>
        new Promise(() => {
          // Never settles: the upload stays running.
        }),
    );
    const { result } = await loaded();

    act(() => result.current.add(2, pdf()));
    await waitFor(() => expect(result.current.uploadingWeek).toBe(2));
    act(() => result.current.add(3, pdf()));

    expect(uploadProgramWeekMaterial).toHaveBeenCalledTimes(1);
  });

  it("stops a running upload on İptal and reloads the list", async () => {
    vi.mocked(uploadProgramWeekMaterial).mockImplementation(
      (_program, _week, _file, { signal }) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(uploadCanceledError()),
          );
        }),
    );
    const { result } = await loaded();
    act(() => result.current.add(2, pdf()));
    await waitFor(() => expect(result.current.uploadPercent).toBe(0));

    act(() => result.current.cancelUpload());

    expect(
      await screen.findByText("Yükleme iptal edildi."),
    ).toBeInTheDocument();
    await waitFor(() => expect(result.current.uploadingWeek).toBeNull());
    await waitFor(() =>
      expect(getProgramWeekMaterials).toHaveBeenCalledTimes(2),
    );
  });

  it("does not list a file whose upload was stopped just as it finished", async () => {
    let finish: (added: ProgramWeekMaterial) => void = () => undefined;
    vi.mocked(uploadProgramWeekMaterial).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = await loaded();
    act(() => result.current.add(2, pdf()));
    await waitFor(() => expect(result.current.uploadingWeek).toBe(2));

    act(() => result.current.cancelUpload());
    act(() => finish(weekMaterial({ id: "late", week: 2 })));

    expect(
      await screen.findByText("Yükleme iptal edildi."),
    ).toBeInTheDocument();
    expect(result.current.materialsOf(2)).toEqual([]);
  });

  it.each([
    [
      "a type the backend refuses",
      new File(["x"], "eski.ppt"),
      "Yalnızca PDF, Word (DOCX), Excel (XLSX) veya PowerPoint (PPTX) dosyası eklenebilir.",
    ],
  ])("refuses %s without uploading", async (_case, file, message) => {
    const { result } = await loaded();

    act(() => result.current.add(1, file));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(uploadProgramWeekMaterial).not.toHaveBeenCalled();
  });

  it("refuses a file over 25 MB without uploading", async () => {
    const { result } = await loaded();
    const big = pdf();
    Object.defineProperty(big, "size", { value: 25 * 1024 * 1024 + 1 });

    act(() => result.current.add(1, big));

    expect(
      await screen.findByText("Dosya 25 MB'tan büyük olamaz."),
    ).toBeInTheDocument();
    expect(uploadProgramWeekMaterial).not.toHaveBeenCalled();
  });

  it("refuses a twenty-first file in a week without uploading", async () => {
    vi.mocked(getProgramWeekMaterials).mockResolvedValue(
      Array.from({ length: 20 }, (_, index) =>
        weekMaterial({ id: `m${index}`, week: 4 }),
      ),
    );
    const { result } = await loaded();

    act(() => result.current.add(4, pdf()));

    expect(
      await screen.findByText("Bir haftaya en fazla 20 dosya eklenebilir."),
    ).toBeInTheDocument();
    expect(uploadProgramWeekMaterial).not.toHaveBeenCalled();
  });

  it("shows the backend's reason when an upload is refused", async () => {
    vi.mocked(uploadProgramWeekMaterial).mockRejectedValue(
      new ClientApiError("Bu hafta henüz kaydedilmedi.", 404),
    );
    const { result } = await loaded();

    act(() => result.current.add(1, pdf()));

    expect(
      await screen.findByText("Bu hafta henüz kaydedilmedi."),
    ).toBeInTheDocument();
    expect(result.current.materialsOf(1)).toEqual([reading]);
  });

  it("removes a file only after the question is confirmed", async () => {
    vi.mocked(deleteProgramWeekMaterial).mockResolvedValue(undefined);
    const { result } = await loaded();

    act(() => result.current.askRemove(reading));
    expect(result.current.removing).toEqual(reading);
    expect(deleteProgramWeekMaterial).not.toHaveBeenCalled();
    act(() => result.current.confirmRemove());

    expect(await screen.findByText("Dosya kaldırıldı.")).toBeInTheDocument();
    expect(deleteProgramWeekMaterial).toHaveBeenCalledWith(
      "program-1",
      reading,
    );
    expect(result.current.materialsOf(1)).toEqual([]);
    expect(result.current.removing).toBeNull();
  });

  it("keeps the file and says so when removing fails", async () => {
    vi.mocked(deleteProgramWeekMaterial).mockRejectedValue("offline");
    const { result } = await loaded();

    act(() => result.current.askRemove(reading));
    act(() => result.current.confirmRemove());

    expect(await screen.findByText("Dosya kaldırılamadı.")).toBeInTheDocument();
    expect(result.current.removing).toBeNull();
    expect(result.current.materialsOf(1)).toEqual([reading]);
  });

  it("closes the question on Vazgeç", async () => {
    const { result } = await loaded();

    act(() => result.current.askRemove(reading));
    act(() => result.current.cancelRemove());

    expect(result.current.removing).toBeNull();
    act(() => result.current.confirmRemove());
    expect(deleteProgramWeekMaterial).not.toHaveBeenCalled();
  });

  it("downloads a file and reports a failed download", async () => {
    vi.mocked(downloadProgramWeekMaterial)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce("offline");
    const { result } = await loaded();

    act(() => result.current.download(reading));
    await waitFor(() => expect(result.current.downloadingId).toBeNull());
    expect(downloadProgramWeekMaterial).toHaveBeenCalledWith(
      "program-1",
      reading,
    );

    act(() => result.current.download(reading));
    expect(await screen.findByText("Dosya indirilemedi.")).toBeInTheDocument();
  });
});
