import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminFrame } from "@/components/admin/admin-frame";
import { UserRole, type AppSession } from "@/interfaces/session";
import { itemAt } from "@test/fixtures/list-assertions";

const harness = vi.hoisted(() => ({ pathname: "/admin" }));
const mockSession = vi.fn<() => AppSession | null>();
const replace = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => harness.pathname,
  useRouter: () => ({ replace }),
}));

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => mockSession(),
  useSession: () => ({ isLoading: false, logout: vi.fn() }),
}));

vi.mock("@/components/common/notification-menu", () => ({
  NotificationMenu: () => null,
}));

function session(role: UserRole): AppSession {
  return {
    userId: "admin-1",
    email: "admin@teknokent.demo",
    fullName: "Demo Admin",
    jobTitle: "",
    role,
  };
}

function frame() {
  return (
    <AdminFrame>
      <p>İçerik</p>
    </AdminFrame>
  );
}

function renderAt(pathname: string) {
  harness.pathname = pathname;
  const view = render(frame());
  return {
    ...view,
    menu: within(screen.getByRole("navigation", { name: "Admin menüsü" })),
  };
}

function hrefs(links: HTMLElement[]) {
  return links.map((link) => link.getAttribute("href"));
}

describe("AdminFrame", () => {
  beforeEach(() => {
    mockSession.mockReset();
    replace.mockReset();
    mockSession.mockReturnValue(session(UserRole.Admin));
  });

  it("keeps five sections on the bar and folds the rest under Yönetim", () => {
    const { menu } = renderAt("/admin");

    expect(hrefs(menu.getAllByRole("link"))).toEqual([
      "/admin",
      "/admin/programs",
      "/admin/mentorships",
      "/admin/meetings",
      "/admin/reporting",
    ]);
    expect(menu.getByRole("button", { name: "Yönetim" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText("İçerik")).toBeInTheDocument();
  });

  it("opens Yönetim on a click with users, institutions and feedback, and no e-mails while that is off", async () => {
    const user = userEvent.setup();
    const { menu } = renderAt("/admin");
    const button = menu.getByRole("button", { name: "Yönetim" });
    expect(button).not.toHaveAttribute("aria-controls");

    await user.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const list = menu.getByRole("list");
    expect(button).toHaveAttribute("aria-controls", list.id);
    expect(
      within(list)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["Kullanıcılar", "Kurumlar", "Geri bildirim"]);
    expect(hrefs(within(list).getAllByRole("link"))).toEqual([
      "/admin/users",
      "/admin/institutions",
      "/admin/feedback",
    ]);
    expect(screen.queryByRole("link", { name: "E-postalar" })).toBeNull();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(menu.queryByRole("list")).toBeNull();
  });

  it("marks Anasayfa active only on the admin home itself", () => {
    const { menu } = renderAt("/admin");

    expect(menu.getByRole("link", { name: "Anasayfa" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(menu.getByRole("link", { name: "Programlar" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(menu.getByRole("button", { name: "Yönetim" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it.each([
    ["/admin/programs/new", "Programlar"],
    ["/admin/mentorships/interventions", "Mentorluklar"],
    ["/admin/meetings", "Görüşmeler"],
    ["/admin/reporting", "Raporlama"],
  ])("marks the section of %s active", (pathname, label) => {
    const { menu } = renderAt(pathname);

    expect(menu.getByRole("link", { name: label })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(menu.getByRole("link", { name: "Anasayfa" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(menu.getByRole("button", { name: "Yönetim" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it.each([
    ["/admin/users/mentors", "Kullanıcılar"],
    ["/admin/institutions", "Kurumlar"],
    ["/admin/feedback", "Geri bildirim"],
  ])(
    "shows Yönetim as the current section on %s and marks its page inside",
    async (pathname, label) => {
      const user = userEvent.setup();
      const { menu } = renderAt(pathname);
      const button = menu.getByRole("button", { name: "Yönetim" });

      expect(button).toHaveAttribute("aria-current", "true");
      expect(button).toHaveClass("bg-action-accent", "text-text-inverse");
      expect(menu.queryByRole("link", { current: "page" })).toBeNull();

      await user.click(button);

      expect(menu.getByRole("link", { current: "page" })).toHaveTextContent(
        label,
      );
    },
  );

  it("works from the keyboard: Enter opens, Tab reaches the pages, Escape closes and returns focus", async () => {
    const user = userEvent.setup();
    const { menu } = renderAt("/admin");
    const button = menu.getByRole("button", { name: "Yönetim" });

    button.focus();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");

    await user.tab();
    expect(menu.getByRole("link", { name: "Kullanıcılar" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes when Tab moves focus past the last page", async () => {
    const user = userEvent.setup();
    const { menu } = renderAt("/admin");
    const button = menu.getByRole("button", { name: "Yönetim" });

    await user.click(button);
    await user.tab();
    await user.tab();
    await user.tab();
    expect(menu.getByRole("link", { name: "Geri bildirim" })).toHaveFocus();
    await user.tab();

    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on a click outside, and stays open for a click inside", async () => {
    const user = userEvent.setup();
    const { menu } = renderAt("/admin");
    const button = menu.getByRole("button", { name: "Yönetim" });

    await user.click(button);
    await user.pointer({
      keys: "[MouseLeft]",
      target: menu.getByRole("list"),
    });
    expect(button).toHaveAttribute("aria-expanded", "true");

    await user.click(screen.getByText("İçerik"));
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when the route changes", async () => {
    const user = userEvent.setup();
    const { menu, rerender } = renderAt("/admin");

    await user.click(menu.getByRole("button", { name: "Yönetim" }));
    harness.pathname = "/admin/users";
    rerender(frame());

    const button = menu.getByRole("button", { name: "Yönetim" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(menu.queryByRole("list")).toBeNull();
  });

  it("lists every page flat on mobile, with the Yönetim pages under a heading", async () => {
    const user = userEvent.setup();
    renderAt("/admin/institutions");

    await user.click(screen.getByRole("button", { name: "Menüyü aç" }));

    const mobile = within(
      itemAt(screen.getAllByRole("navigation", { name: "Admin menüsü" }), 1),
    );
    expect(hrefs(mobile.getAllByRole("link"))).toEqual([
      "/admin",
      "/admin/programs",
      "/admin/mentorships",
      "/admin/meetings",
      "/admin/reporting",
      "/admin/users",
      "/admin/institutions",
      "/admin/feedback",
    ]);
    expect(mobile.queryByRole("button")).toBeNull();
    const group = within(mobile.getByRole("group", { name: "Yönetim" }));
    expect(hrefs(group.getAllByRole("link"))).toEqual([
      "/admin/users",
      "/admin/institutions",
      "/admin/feedback",
    ]);
    expect(group.getByRole("link", { name: "Kurumlar" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("sends a coordinator to their own home instead of showing the admin frame", () => {
    mockSession.mockReturnValue(session(UserRole.Coordinator));
    harness.pathname = "/admin";

    render(frame());

    expect(screen.queryByText("İçerik")).toBeNull();
    expect(replace).toHaveBeenCalledWith("/coordinator");
  });
});
