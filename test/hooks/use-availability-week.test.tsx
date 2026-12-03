import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  MENTOR_AVAILABILITY_WEEK_QUERY_KEY,
  useAvailabilityEditor,
  useAvailabilityWeekConfirm,
  useAvailabilityWeekPrompt,
} from "@/hooks/use-availability-week";
import type { MentorAvailabilityWeek } from "@/interfaces/mentor";
import { ToastTone } from "@/interfaces/toast";
import { ClientApiError } from "@/lib/client/api";
import {
  confirmAvailabilityWeek,
  dismissAvailabilityWeek,
  getAvailabilityWeek,
} from "@/lib/client/mentor-profile";
import { createTestQueryClient } from "@test/test-utils";

const { showToast, navigation } = vi.hoisted(() => ({
  showToast: vi.fn(),
  navigation: {
    pathname: "/mentor-dashboard",
    search: "",
    replace: vi.fn<(href: string) => void>(),
  },
}));

vi.mock("@/stores/toast-store", () => ({
  useToast: () => ({ showToast }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));

vi.mock("@/lib/client/mentor-profile", () => ({
  getAvailabilityWeek: vi.fn(),
  confirmAvailabilityWeek: vi.fn(),
  dismissAvailabilityWeek: vi.fn(),
}));

function week(
  overrides: Partial<MentorAvailabilityWeek> = {},
): MentorAvailabilityWeek {
  return {
    weekStart: "2026-12-07",
    weekEnd: "2026-12-13",
    confirmedAt: null,
    dismissedAt: null,
    promptDue: true,
    ...overrides,
  };
}

function setup() {
  const queryClient = createTestQueryClient();
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }
  return { queryClient, wrapper: Wrapper };
}

describe("useAvailabilityWeekPrompt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigation.pathname = "/mentor-dashboard";
    navigation.search = "";
  });

  it("asks a mentor the backend wants asked, with the week's dates", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    const { wrapper } = setup();

    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isOpen).toBe(true));
    expect(result.current.rangeLabel).toMatch(/7.*13 Aralık/);
    expect(result.current.isEditing).toBe(false);
    expect(result.current.isBusy).toBe(false);
  });

  it("stays closed when the backend does not ask", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(
      week({ promptDue: false }),
    );
    const { wrapper } = setup();

    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.rangeLabel).not.toBe(""));
    expect(result.current.isOpen).toBe(false);
  });

  it("stays closed while the e-mail's link has the editor open, and asks on the profile page otherwise", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    navigation.pathname = "/mentor-profile";
    navigation.search = "availability=edit";
    const { wrapper } = setup();

    const { result, rerender } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });

    await waitFor(() => expect(result.current.rangeLabel).not.toBe(""));
    expect(result.current.isOpen).toBe(false);
    navigation.search = "";
    rerender();
    expect(result.current.isOpen).toBe(true);
  });

  it("confirms the week, closes and says so", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    const confirmed = week({
      confirmedAt: "2026-12-08T08:00:00Z",
      promptDue: false,
    });
    vi.mocked(confirmAvailabilityWeek).mockResolvedValue(confirmed);
    const { wrapper, queryClient } = setup();
    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isOpen).toBe(true));

    act(() => result.current.confirm());

    await waitFor(() => expect(result.current.isOpen).toBe(false));
    expect(confirmAvailabilityWeek).toHaveBeenCalledOnce();
    expect(
      queryClient.getQueryData(MENTOR_AVAILABILITY_WEEK_QUERY_KEY),
    ).toEqual(confirmed);
    expect(showToast).toHaveBeenCalledWith({
      message: "Bu haftaki saatlerin onaylandı.",
      tone: ToastTone.Success,
    });
  });

  it("sends no second answer while one is on its way", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    vi.mocked(confirmAvailabilityWeek).mockReturnValue(
      new Promise<MentorAvailabilityWeek>(() => {}),
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isOpen).toBe(true));

    act(() => result.current.confirm());
    await waitFor(() => expect(result.current.isBusy).toBe(true));
    act(() => result.current.dismiss());

    expect(dismissAvailabilityWeek).not.toHaveBeenCalled();
  });

  it("puts the prompt away for the week without a toast", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    vi.mocked(dismissAvailabilityWeek).mockResolvedValue(
      week({ dismissedAt: "2026-12-08T08:00:00Z", promptDue: false }),
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isOpen).toBe(true));

    act(() => result.current.dismiss());

    await waitFor(() => expect(result.current.isOpen).toBe(false));
    expect(dismissAvailabilityWeek).toHaveBeenCalledOnce();
    expect(showToast).not.toHaveBeenCalled();
  });

  it("stays open and explains when an answer fails", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    vi.mocked(confirmAvailabilityWeek).mockRejectedValue(
      new ClientApiError("Sunucuya ulaşılamadı.", 503),
    );
    vi.mocked(dismissAvailabilityWeek).mockRejectedValue("offline");
    const { wrapper } = setup();
    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isOpen).toBe(true));

    act(() => result.current.confirm());
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Sunucuya ulaşılamadı.",
        tone: ToastTone.Error,
      }),
    );
    act(() => result.current.dismiss());
    await waitFor(() =>
      expect(showToast).toHaveBeenCalledWith({
        message: "Hatırlatma kapatılamadı. Lütfen tekrar dene.",
        tone: ToastTone.Error,
      }),
    );
    expect(result.current.isOpen).toBe(true);
  });

  it("swaps the prompt for the editor and comes back when the editor closes", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(week());
    const { wrapper } = setup();
    const { result } = renderHook(() => useAvailabilityWeekPrompt(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isOpen).toBe(true));

    act(() => result.current.update());
    expect(result.current.isEditing).toBe(true);
    expect(result.current.isOpen).toBe(false);

    act(() => result.current.closeEditor());
    expect(result.current.isEditing).toBe(false);
    expect(result.current.isOpen).toBe(true);
  });
});

describe("useAvailabilityWeekConfirm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("offers the confirm until the week is confirmed, then calls back", async () => {
    vi.mocked(getAvailabilityWeek).mockResolvedValue(
      week({ promptDue: false }),
    );
    vi.mocked(confirmAvailabilityWeek).mockResolvedValue(
      week({ confirmedAt: "2026-12-08T08:00:00Z", promptDue: false }),
    );
    const onConfirmed = vi.fn<() => void>();
    const { wrapper } = setup();
    const { result } = renderHook(
      () => useAvailabilityWeekConfirm(onConfirmed),
      { wrapper },
    );
    expect(result.current.canConfirm).toBe(false);
    expect(result.current.rangeLabel).toBe("");
    await waitFor(() => expect(result.current.canConfirm).toBe(true));

    act(() => result.current.confirm());

    await waitFor(() => expect(result.current.canConfirm).toBe(false));
    expect(onConfirmed).toHaveBeenCalledOnce();
    expect(result.current.isConfirming).toBe(false);
  });
});

describe("useAvailabilityEditor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    navigation.pathname = "/mentor-profile";
    navigation.search = "";
  });

  it("opens straight away from the e-mail link and drops the link when closed", () => {
    navigation.search = "availability=edit";

    const { result } = renderHook(() => useAvailabilityEditor());

    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
    expect(navigation.replace).toHaveBeenCalledWith("/mentor-profile");
  });

  it("follows the link when it is opened or left on the page itself", () => {
    const { result, rerender } = renderHook(() => useAvailabilityEditor());
    expect(result.current.isOpen).toBe(false);

    navigation.search = "availability=edit";
    rerender();
    expect(result.current.isOpen).toBe(true);

    navigation.search = "";
    rerender();
    expect(result.current.isOpen).toBe(false);
  });

  it("starts closed without the link and leaves the address alone", () => {
    const { result } = renderHook(() => useAvailabilityEditor());

    expect(result.current.isOpen).toBe(false);
    act(() => result.current.open());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.close());
    expect(result.current.isOpen).toBe(false);
    expect(navigation.replace).not.toHaveBeenCalled();
  });
});
