import { describe, expect, it } from "vitest";

import {
  menteePictureHref,
  mentorPictureHref,
} from "@/lib/profile-picture-links";

const linked: ReadonlySet<string> = new Set(["asked"]);

describe("mentorPictureHref", () => {
  it("opens the encoded mentor page", () => {
    expect(mentorPictureHref("mentor/1")).toBe("/mentors/mentor%2F1");
  });
});

describe("menteePictureHref", () => {
  it("opens a mentee of a startup the mentor is tied to", () => {
    expect(
      menteePictureHref(
        { userId: "mentee 1", organizationId: "asked" },
        "mentor-1",
        linked,
      ),
    ).toBe("/people/mentee%201");
  });

  it("opens nothing for a startup the mentor is not tied to", () => {
    expect(
      menteePictureHref(
        { userId: "mentee-1", organizationId: "other" },
        "mentor-1",
        linked,
      ),
    ).toBeNull();
  });

  it("opens nothing without a startup or for the mentor's own picture", () => {
    expect(
      menteePictureHref(
        { userId: "mentee-1", organizationId: null },
        "mentor-1",
        linked,
      ),
    ).toBeNull();
    expect(
      menteePictureHref(
        { userId: "mentor-1", organizationId: "asked" },
        "mentor-1",
        linked,
      ),
    ).toBeNull();
  });
});
