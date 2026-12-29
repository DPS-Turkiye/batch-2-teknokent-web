import { describe, expect, it, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import { postUpload } from "@/lib/client/documents";
import { downloadBackendFile } from "@/lib/client/download";
import {
  deleteProgramWeekMaterial,
  downloadMyWeekMaterial,
  downloadProgramWeekMaterial,
  getMyWeekMaterials,
  getProgramWeekMaterials,
  uploadProgramWeekMaterial,
} from "@/lib/client/program-week-materials";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";
import { itemAt } from "@test/fixtures/list-assertions";
import { weekMaterial } from "@test/fixtures/program-week-material";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/documents", () => ({ postUpload: vi.fn() }));
vi.mock("@/lib/client/download", () => ({ downloadBackendFile: vi.fn() }));

const calls: ClientCall[] = [
  {
    title: "getProgramWeekMaterials reads every week's files of the program",
    call: () => getProgramWeekMaterials("prog/1"),
    method: "get",
    args: ["/api/coordinator/programs/prog%2F1/weeks/materials"],
  },
  {
    title: "deleteProgramWeekMaterial deletes the file from its week",
    call: () =>
      deleteProgramWeekMaterial(
        "prog/1",
        weekMaterial({ id: "mat/1", week: 3 }),
      ),
    method: "delete",
    args: ["/api/coordinator/programs/prog%2F1/weeks/3/materials/mat%2F1"],
    returnsNothing: true,
  },
  {
    title: "getMyWeekMaterials reads the files of the caller's visible weeks",
    call: () => getMyWeekMaterials(),
    method: "get",
    args: ["/api/programs/mine/weeks/materials", { params: {} }],
  },
  {
    title: "getMyWeekMaterials names another of the startup's programs",
    call: () => getMyWeekMaterials("p-2"),
    method: "get",
    args: [
      "/api/programs/mine/weeks/materials",
      { params: { programId: "p-2" } },
    ],
  },
];

describe("program week material calls", () => {
  itSendsEachClientCall(calls, backendHttp);

  it("uploads the file alone to the week, with progress and İptal", async () => {
    const added = weekMaterial({ week: 3 });
    vi.mocked(postUpload).mockResolvedValue(added);
    const file = new File(["%PDF"], "Hafta 3.pdf", {
      type: "application/pdf",
    });
    const options = {
      onProgress: vi.fn(),
      signal: new AbortController().signal,
    };

    await expect(
      uploadProgramWeekMaterial("prog/1", 3, file, options),
    ).resolves.toBe(added);

    const [path, form, idToken, sent] = itemAt(
      vi.mocked(postUpload).mock.calls,
      0,
    );
    expect(path).toBe("/api/coordinator/programs/prog%2F1/weeks/3/materials");
    expect(form.get("file")).toBe(file);
    expect([...form.keys()]).toEqual(["file"]);
    expect(idToken).toBeUndefined();
    expect(sent).toBe(options);
  });

  it("downloads a participant's file through their own program's path", async () => {
    await downloadMyWeekMaterial(
      weekMaterial({ id: "mat/1", filename: "Okuma.docx" }),
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      "/api/programs/mine/weeks/materials/mat%2F1/content",
      {},
      "Okuma.docx",
    );
  });

  it("downloads a file of another of the startup's programs by naming it", async () => {
    await downloadMyWeekMaterial(
      weekMaterial({ id: "mat/1", filename: "Okuma.docx" }),
      "p-2",
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      "/api/programs/mine/weeks/materials/mat%2F1/content",
      { programId: "p-2" },
      "Okuma.docx",
    );
  });

  it("downloads a file under its own name", async () => {
    await downloadProgramWeekMaterial(
      "prog/1",
      weekMaterial({ id: "mat/1", filename: "Okuma.docx" }),
    );

    expect(downloadBackendFile).toHaveBeenCalledWith(
      "/api/coordinator/programs/prog%2F1/weeks/materials/mat%2F1/content",
      {},
      "Okuma.docx",
    );
  });
});
