import { describe, expect, it, vi } from "vitest";

import { InstitutionKind } from "@/interfaces/program-institution";
import { backendHttp } from "@/lib/client/backend-http";
import { postUpload } from "@/lib/client/documents";
import {
  createInstitution,
  deleteInstitution,
  getInstitutions,
  moveProgramToInstitution,
  removeInstitutionLogo,
  updateInstitution,
  uploadInstitutionLogo,
} from "@/lib/client/program-institutions";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";
import { itemAt } from "@test/fixtures/list-assertions";
import { adminInstitution } from "@test/fixtures/program-institution";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);
vi.mock("@/lib/client/documents", () => ({ postUpload: vi.fn() }));

const input = { name: "Bilkent Cyberpark", kind: InstitutionKind.Technopark };

const calls: ClientCall[] = [
  {
    title: "getInstitutions reads every institution",
    call: () => getInstitutions(),
    method: "get",
    args: ["/api/admin/institutions"],
  },
  {
    title: "createInstitution adds one",
    call: () => createInstitution(input),
    method: "post",
    args: ["/api/admin/institutions", input],
  },
  {
    title: "updateInstitution saves its name and kind",
    call: () => updateInstitution("inst/1", input),
    method: "put",
    args: ["/api/admin/institutions/inst%2F1", input],
  },
  {
    title: "deleteInstitution deletes it",
    call: () => deleteInstitution("inst/1"),
    method: "delete",
    args: ["/api/admin/institutions/inst%2F1"],
    returnsNothing: true,
  },
  {
    title: "moveProgramToInstitution puts a program under another institution",
    call: () => moveProgramToInstitution("prog/1", "inst-2"),
    method: "put",
    args: [
      "/api/admin/programs/prog%2F1/institution",
      { institutionId: "inst-2" },
    ],
  },
  {
    title: "removeInstitutionLogo drops its logo",
    call: () => removeInstitutionLogo("inst/1"),
    method: "delete",
    args: ["/api/admin/institutions/inst%2F1/logo"],
  },
];

describe("program institution calls", () => {
  itSendsEachClientCall(calls, backendHttp);

  it("uploads the logo file alone", async () => {
    const saved = adminInstitution({ logoPath: "/logo" });
    vi.mocked(postUpload).mockResolvedValue(saved);
    const file = new File(["png"], "logo.png", { type: "image/png" });

    await expect(uploadInstitutionLogo("inst/1", file)).resolves.toBe(saved);

    const [path, form] = itemAt(vi.mocked(postUpload).mock.calls, 0);
    expect(path).toBe("/api/admin/institutions/inst%2F1/logo");
    expect(form.get("file")).toBe(file);
    expect([...form.keys()]).toEqual(["file"]);
  });
});
