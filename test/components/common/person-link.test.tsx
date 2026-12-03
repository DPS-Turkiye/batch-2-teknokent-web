import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PersonLink } from "@/components/common/person-link";

describe("PersonLink", () => {
  it("opens the person's page from the whole row, picture included, named for them", () => {
    render(
      <PersonLink userId="p 1" name="Elif Kaya" linked className="row">
        <span>EK</span>
        <span>Elif Kaya</span>
      </PersonLink>,
    );

    expect(
      screen.getByRole("link", { name: "Elif Kaya profilini aç" }),
    ).toHaveAttribute("href", "/people/p%201");
  });

  it("stays a plain row when the viewer may not open the person", () => {
    render(
      <PersonLink userId="p-1" name="Elif Kaya" linked={false} className="row">
        <span>Elif Kaya</span>
      </PersonLink>,
    );

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Elif Kaya")).toBeInTheDocument();
  });
});
