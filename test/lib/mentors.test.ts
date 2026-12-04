import { describe, expect, it } from "vitest";

import { isMentorProfile } from "@/lib/mentors";
import { mentorProfile } from "@test/fixtures/mentors";

describe("isMentorProfile", () => {
  it("validates a complete mentor profile", () => {
    expect(isMentorProfile(mentorProfile)).toBe(true);
    expect(isMentorProfile({ ...mentorProfile, specialties: null })).toBe(
      false,
    );
  });

  it("accepts a mentor with or without an e-mail, but not a malformed one", () => {
    expect(isMentorProfile({ ...mentorProfile, email: null })).toBe(true);
    expect(
      isMentorProfile({ ...mentorProfile, email: "mentor@example.com" }),
    ).toBe(true);
    expect(isMentorProfile({ ...mentorProfile, email: 42 })).toBe(false);
    expect(isMentorProfile({ ...mentorProfile, email: undefined })).toBe(false);
  });
});
