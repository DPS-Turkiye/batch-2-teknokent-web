import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useStoredDocuments } from "@/hooks/use-stored-documents";
import { DocumentKind } from "@/interfaces/startup-document";
import { listDocuments } from "@/lib/client/documents";
import { currentIdToken } from "@/lib/firebase/auth";
import { createTestQueryClient } from "@test/test-utils";

vi.mock("@/lib/client/documents", () => ({ listDocuments: vi.fn() }));
vi.mock("@/lib/firebase/auth", () => ({ currentIdToken: vi.fn() }));

const cv = {
  id: "d-1",
  kind: DocumentKind.Cv,
  originalFilename: "cv.pdf",
  sizeBytes: 2,
};

function Wrapper({ children }: { children: ReactNode }) {
  const [client] = useState(createTestQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useStoredDocuments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listDocuments).mockResolvedValue([cv]);
  });

  it.each([
    ["on the tab's own token", "id-token", "id-token"],
    ["on the session in a second tab", null, undefined],
  ])("finds the stored CV %s", async (_case, token, sent) => {
    vi.mocked(currentIdToken).mockResolvedValue(token);

    const { result } = renderHook(() => useStoredDocuments(), {
      wrapper: Wrapper,
    });

    await waitFor(() =>
      expect(result.current.byKind(DocumentKind.Cv)).toEqual(cv),
    );
    expect(listDocuments).toHaveBeenCalledWith(sent);
  });
});
