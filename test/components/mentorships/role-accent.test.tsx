import { render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { describe, expect, it, vi } from "vitest";

import { RoleAccent } from "@/components/mentorships/role-accent";
import { UserRole } from "@/interfaces/session";
import { accentOf, MENTOR_ACCENT } from "@test/accent";

const auth = vi.hoisted((): { session: { role: UserRole } | null } => ({
  session: null,
}));

vi.mock("@/components/providers/session-provider", () => ({
  useSession: () => auth,
}));

function showPopup() {
  render(
    createPortal(
      <RoleAccent>
        <p>popup</p>
      </RoleAccent>,
      document.body,
    ),
  );
  return screen.getByText("popup");
}

describe("RoleAccent", () => {
  it("gives a mentor's popup outside the page the blue accent", () => {
    auth.session = { role: UserRole.Mentor };
    expect(accentOf(showPopup())).toBe(MENTOR_ACCENT);
  });

  it.each([UserRole.Mentee, UserRole.Coordinator, UserRole.Admin])(
    "leaves a %s popup on the default palette",
    (role) => {
      auth.session = { role };
      expect(accentOf(showPopup())).toBe("");
    },
  );

  it("leaves a signed-out visitor's popup on the default palette", () => {
    auth.session = null;
    expect(accentOf(showPopup())).toBe("");
  });
});
