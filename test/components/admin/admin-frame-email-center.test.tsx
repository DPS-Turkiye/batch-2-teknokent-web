import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AdminFrame } from "@/components/admin/admin-frame";
import { UserRole } from "@/interfaces/session";

const harness = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("@/lib/email-center", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email-center")>()),
  EMAIL_CENTER_ENABLED: true,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => harness.pathname,
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/components/providers/session-provider", () => ({
  useAppSession: () => ({
    userId: "admin-1",
    email: "admin@teknokent.demo",
    fullName: "Demo Admin",
    jobTitle: "",
    role: UserRole.Admin,
  }),
  useSession: () => ({ isLoading: false, logout: vi.fn() }),
}));

vi.mock("@/components/common/notification-menu", () => ({
  NotificationMenu: () => null,
}));

describe("AdminFrame with the e-mail center on", () => {
  it("lists E-postalar last under Yönetim and shows Yönetim as current on its page", async () => {
    const user = userEvent.setup();
    harness.pathname = "/admin/emails";
    render(
      <AdminFrame>
        <p>İçerik</p>
      </AdminFrame>,
    );
    const menu = within(
      screen.getByRole("navigation", { name: "Admin menüsü" }),
    );
    expect(menu.queryByRole("link", { name: "E-postalar" })).toBeNull();
    const button = menu.getByRole("button", { name: "Yönetim" });
    expect(button).toHaveAttribute("aria-current", "true");

    await user.click(button);

    const links = within(menu.getByRole("list")).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Kullanıcılar",
      "Kurumlar",
      "Geri bildirim",
      "E-postalar",
    ]);
    expect(menu.getByRole("link", { name: "E-postalar" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
