import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DangerZoneSection } from "@/components/profile/danger-zone-section";
import {
  AccountDeletionBlock,
  type SelfDeletionOptions,
} from "@/interfaces/self-deletion";
import { UserRole } from "@/interfaces/session";
import { replaceLocation } from "@/lib/assign-location";
import { ClientApiError } from "@/lib/client/api";
import {
  deleteOwnAccount,
  deleteOwnStartup,
  getSelfDeletionOptions,
} from "@/lib/client/self-deletion";
import {
  currentIdToken,
  currentSignInTime,
  signOutOfFirebase,
} from "@/lib/firebase/auth";
import { accountDeletedHref } from "@/lib/self-deletion";
import { accentOf, MENTOR_ACCENT } from "@test/accent";
import { renderWithQueryClient } from "@test/test-utils";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
const auth = vi.hoisted(
  (): {
    logout: ReturnType<typeof vi.fn>;
    refresh: ReturnType<typeof vi.fn>;
    session: { userId: string; role: UserRole } | null;
  } => ({ logout: vi.fn(), refresh: vi.fn(), session: null }),
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: navigation.replace }),
}));
vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => auth,
}));
vi.mock("@/lib/client/self-deletion", () => ({
  deleteOwnAccount: vi.fn(),
  deleteOwnStartup: vi.fn(),
  getSelfDeletionOptions: vi.fn(),
}));
vi.mock("@/lib/firebase/auth", () => ({
  currentIdToken: vi.fn(),
  currentSignInTime: vi.fn(),
  signOutOfFirebase: vi.fn(),
}));
vi.mock("@/lib/assign-location", () => ({ replaceLocation: vi.fn() }));

const member: SelfDeletionOptions = {
  account: { allowed: true, blockedReason: null },
  startup: null,
};
const founder: SelfDeletionOptions = {
  account: { allowed: false, blockedReason: AccountDeletionBlock.Founder },
  startup: { id: "org-1", name: "Döngü Labs" },
};

function show(options: SelfDeletionOptions) {
  vi.mocked(getSelfDeletionOptions).mockResolvedValue(options);
  return renderWithQueryClient(<DangerZoneSection />);
}

async function throughTheExplanation(button: string) {
  await userEvent.click(await screen.findByRole("button", { name: button }));
  const dialog = screen.getByRole("dialog");
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Devam et" }),
  );
  return dialog;
}

describe("DangerZoneSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.session = { userId: "user-1", role: UserRole.Mentee };
    auth.logout.mockResolvedValue(undefined);
    auth.refresh.mockResolvedValue(null);
    vi.mocked(currentIdToken).mockResolvedValue("id-token");
    vi.mocked(currentSignInTime).mockResolvedValue(new Date());
    vi.mocked(signOutOfFirebase).mockResolvedValue(undefined);
  });

  it("scrolls itself into view when the address asks for it", async () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    window.location.hash = "#tehlikeli-bolge";
    const { unmount } = show(member);
    await screen.findByRole("button", { name: "Hesabımı sil" });
    expect(scrollIntoView).toHaveBeenCalledOnce();
    unmount();

    scrollIntoView.mockClear();
    window.location.hash = "";
    show(member);
    await screen.findByRole("button", { name: "Hesabımı sil" });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("offers nothing to a coordinator, and does not even ask", async () => {
    auth.session = { userId: "user-1", role: UserRole.Coordinator };
    renderWithQueryClient(<DangerZoneSection />);

    await Promise.resolve();
    expect(screen.queryByText("Tehlikeli bölge")).not.toBeInTheDocument();
    expect(getSelfDeletionOptions).not.toHaveBeenCalled();
  });

  it("offers nothing when the backend says the person is staff", async () => {
    show({
      account: { allowed: false, blockedReason: AccountDeletionBlock.Staff },
      startup: null,
    });

    await vi.waitFor(() => expect(getSelfDeletionOptions).toHaveBeenCalled());
    expect(screen.queryByText("Tehlikeli bölge")).not.toBeInTheDocument();
  });

  it("explains first, then deletes the account only once SİL is typed, and leaves for the landing page", async () => {
    vi.mocked(deleteOwnAccount).mockResolvedValue({
      deletedUserId: "user-1",
      cleanupPending: false,
    });
    show(member);

    await userEvent.click(
      await screen.findByRole("button", { name: "Hesabımı sil" }),
    );
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Silinecekler");
    expect(dialog).toHaveTextContent("Kalacaklar");
    expect(dialog).toHaveTextContent("Silinmiş kullanıcı");
    expect(deleteOwnAccount).not.toHaveBeenCalled();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Devam et" }),
    );
    const confirm = within(dialog).getByRole("button", {
      name: "Hesabımı kalıcı olarak sil",
    });
    expect(confirm).toBeDisabled();
    const input = within(dialog).getByRole("textbox");
    await userEvent.type(input, "SİLL");
    expect(confirm).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, "sil");
    expect(confirm).toBeEnabled();

    await userEvent.click(confirm);

    await vi.waitFor(() =>
      expect(replaceLocation).toHaveBeenCalledWith(accountDeletedHref()),
    );
    expect(deleteOwnAccount).toHaveBeenCalledWith("sil", "id-token");
    expect(signOutOfFirebase).toHaveBeenCalled();
    // The provider's logout would start its own redirect to /login.
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it("locks the dialog after a successful delete so it cannot be sent twice", async () => {
    vi.mocked(deleteOwnAccount).mockResolvedValue({
      deletedUserId: "user-1",
      cleanupPending: false,
    });
    let signedOut = () => {};
    vi.mocked(signOutOfFirebase).mockReturnValue(
      new Promise<void>((resolve) => {
        signedOut = resolve;
      }),
    );
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");
    await userEvent.type(within(dialog).getByRole("textbox"), "SİL");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Hesabımı kalıcı olarak sil",
      }),
    );

    await vi.waitFor(() => expect(signOutOfFirebase).toHaveBeenCalled());
    expect(
      within(dialog).getByRole("button", { name: "Siliniyor…" }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("button", { name: "Vazgeç" }),
    ).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(deleteOwnAccount).toHaveBeenCalledTimes(1);
    signedOut();
  });

  it("does not reopen the dialog when it is cancelled while the sign-in time is read", async () => {
    let signInTime = (_: Date) => {};
    vi.mocked(currentSignInTime).mockReturnValue(
      new Promise<Date>((resolve) => {
        signInTime = resolve;
      }),
    );
    show(member);

    await userEvent.click(
      await screen.findByRole("button", { name: "Hesabımı sil" }),
    );
    const dialog = screen.getByRole("dialog");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Devam et" }),
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Vazgeç" }),
    );
    signInTime(new Date());

    await Promise.resolve();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes and asks again when the backend says a startup was founded meanwhile", async () => {
    vi.mocked(deleteOwnAccount).mockRejectedValue(
      new ClientApiError("Founder", 409, "SELF_DELETE_FOUNDER"),
    );
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");
    await userEvent.type(within(dialog).getByRole("textbox"), "SİL");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Hesabımı kalıcı olarak sil",
      }),
    );

    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await vi.waitFor(() =>
      expect(getSelfDeletionOptions).toHaveBeenCalledTimes(2),
    );
  });

  it("keeps a founder's account button off until the startup is deleted", async () => {
    show(founder);

    const account = await screen.findByRole("button", { name: "Hesabımı sil" });
    expect(account).toBeDisabled();
    expect(
      screen.getByText(/Hesabını silmeden önce startup'ı silmelisin/),
    ).toBeInTheDocument();
  });

  it("deletes the startup only with its exact name, then returns to the profile", async () => {
    vi.mocked(deleteOwnStartup).mockResolvedValue({
      deletedOrganizationId: "org-1",
      cleanupPending: false,
    });
    show(founder);

    const dialog = await throughTheExplanation("Startup'ı sil");
    const confirm = within(dialog).getByRole("button", {
      name: "Startup'ı kalıcı olarak sil",
    });
    const input = within(dialog).getByRole("textbox");
    await userEvent.type(input, "döngü labs");
    expect(confirm).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, "Döngü Labs");

    await userEvent.click(confirm);

    expect(await screen.findByText("Startup silindi.")).toBeInTheDocument();
    expect(deleteOwnStartup).toHaveBeenCalledWith("Döngü Labs", "id-token");
    await vi.waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith("/profile/personal"),
    );
    expect(auth.refresh).toHaveBeenCalled();
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  it("asks for a fresh sign-in when the last one is too old", async () => {
    vi.mocked(currentSignInTime).mockResolvedValue(
      new Date(Date.now() - 60 * 60 * 1000),
    );
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");
    expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Yeniden giriş yap" }),
    );

    await vi.waitFor(() =>
      expect(replaceLocation).toHaveBeenCalledWith(
        "/login?next=%2Fprofile%2Fpersonal",
      ),
    );
    expect(auth.logout).toHaveBeenCalled();
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });

  it("is shown in a second tab, where deleting still asks for a fresh sign-in", async () => {
    vi.mocked(currentIdToken).mockResolvedValue(null);
    vi.mocked(currentSignInTime).mockResolvedValue(null);
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");

    expect(getSelfDeletionOptions).toHaveBeenCalledWith(undefined);
    expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Yeniden giriş yap" }),
    ).toBeInTheDocument();
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });

  it("deletes nothing when the tab's sign-in is gone by the time it is confirmed", async () => {
    show(member);
    const dialog = await throughTheExplanation("Hesabımı sil");
    vi.mocked(currentIdToken).mockResolvedValue(null);
    await userEvent.type(within(dialog).getByRole("textbox"), "SİL");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Hesabımı kalıcı olarak sil",
      }),
    );

    expect(
      await screen.findByText(/bu işlemden önce yeniden giriş yapman/),
    ).toBeInTheDocument();
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });

  it("switches to the fresh sign-in when the backend finds the sign-in too old", async () => {
    vi.mocked(deleteOwnAccount).mockRejectedValue(
      new ClientApiError("Sign in again", 409, "REAUTH_REQUIRED"),
    );
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");
    await userEvent.type(within(dialog).getByRole("textbox"), "SİL");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Hesabımı kalıcı olarak sil",
      }),
    );

    expect(
      await within(dialog).findByRole("button", { name: "Yeniden giriş yap" }),
    ).toBeInTheDocument();
    expect(replaceLocation).not.toHaveBeenCalled();
  });

  it("says so and stays when the deletion fails", async () => {
    vi.mocked(deleteOwnAccount).mockRejectedValue(
      new ClientApiError("Hesap silinemedi.", 502),
    );
    show(member);

    const dialog = await throughTheExplanation("Hesabımı sil");
    await userEvent.type(within(dialog).getByRole("textbox"), "SİL");
    await userEvent.click(
      within(dialog).getByRole("button", {
        name: "Hesabımı kalıcı olarak sil",
      }),
    );

    expect(await screen.findByText("Hesap silinemedi.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it.each([
    [UserRole.Mentor, MENTOR_ACCENT],
    [UserRole.Mentee, ""],
  ])(
    "carries the %s accent into the dialog outside the page",
    async (role, accent) => {
      auth.session = { userId: "user-1", role };
      show(member);

      await userEvent.click(
        await screen.findByRole("button", { name: "Hesabımı sil" }),
      );

      expect(accentOf(screen.getByRole("dialog"))).toBe(accent);
    },
  );

  it("closes on Vazgeç without deleting anything", async () => {
    show(member);

    await userEvent.click(
      await screen.findByRole("button", { name: "Hesabımı sil" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Vazgeç" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deleteOwnAccount).not.toHaveBeenCalled();
  });
});
