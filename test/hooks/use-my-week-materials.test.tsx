import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Toaster } from "@/components/common/toaster";
import { useMyWeekMaterials } from "@/hooks/use-my-week-materials";
import { ClientApiError } from "@/lib/client/api";
import {
  downloadMyWeekMaterial,
  getMyWeekMaterials,
} from "@/lib/client/program-week-materials";
import { weekMaterial } from "@test/fixtures/program-week-material";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/program-week-materials", () => ({
  downloadMyWeekMaterial: vi.fn(),
  getMyWeekMaterials: vi.fn(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <>
        {children}
        <Toaster />
      </>
    </QueryClientProvider>
  );
}

const reading = weekMaterial({ id: "reading", week: 2, filename: "okuma.pdf" });

beforeEach(() => {
  vi.mocked(getMyWeekMaterials).mockReset().mockResolvedValue([reading]);
  vi.mocked(downloadMyWeekMaterial).mockReset();
});

describe("useMyWeekMaterials", () => {
  it("gives each visible week its files", async () => {
    const { result } = renderHook(() => useMyWeekMaterials(), { wrapper });

    await waitFor(() =>
      expect(result.current.materialsOf(2)).toEqual([reading]),
    );
    expect(result.current.materialsOf(3)).toEqual([]);
  });

  it("reads and downloads the files of the program it is asked for", async () => {
    const { result } = renderHook(() => useMyWeekMaterials("p-2"), { wrapper });
    await waitFor(() => expect(result.current.materialsOf(2)).toHaveLength(1));

    act(() => result.current.download(reading));
    await waitFor(() => expect(result.current.downloadingId).toBeNull());

    expect(getMyWeekMaterials).toHaveBeenCalledWith("p-2");
    expect(downloadMyWeekMaterial).toHaveBeenCalledWith(reading, "p-2");
  });

  it("gives someone outside the program no files and no error", async () => {
    vi.mocked(getMyWeekMaterials).mockRejectedValue(
      new ClientApiError("Bu programın haftalık planını göremezsin.", 403),
    );
    const { result } = renderHook(() => useMyWeekMaterials(), { wrapper });

    await waitFor(() => expect(getMyWeekMaterials).toHaveBeenCalledTimes(1));
    expect(result.current.materialsOf(2)).toEqual([]);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("downloads a file and reports a failed download", async () => {
    vi.mocked(downloadMyWeekMaterial)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce("offline");
    const { result } = renderHook(() => useMyWeekMaterials(), { wrapper });
    await waitFor(() => expect(result.current.materialsOf(2)).toHaveLength(1));

    act(() => result.current.download(reading));
    await waitFor(() => expect(result.current.downloadingId).toBeNull());
    expect(downloadMyWeekMaterial).toHaveBeenCalledWith(reading, null);

    act(() => result.current.download(reading));
    expect(await screen.findByText("Dosya indirilemedi.")).toBeInTheDocument();
  });
});
