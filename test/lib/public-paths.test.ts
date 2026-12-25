import { describe, expect, it } from "vitest";

import {
  attendancePath,
  isAttendancePath,
  isPublicPath,
  loginPathFor,
  NOTIFICATION_SETTINGS_PATH,
  phoneLoginKeepsNext,
  safeNextPath,
} from "@/lib/public-paths";
import { RECORDING_NOTICE_PATH } from "@/lib/recording-notice";

describe("safeNextPath", () => {
  it("keeps an in-app path", () => {
    expect(safeNextPath("/programs/42?tab=onaylar")).toBe(
      "/programs/42?tab=onaylar",
    );
  });

  // Each of these is read by browsers as another site.
  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "evil.example",
  ])("drops %j", (next) => {
    expect(safeNextPath(next)).toBeNull();
  });

  it("drops nothing", () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath("")).toBeNull();
  });
});

describe("isPublicPath", () => {
  // OTG's "Menton'a git" button and its redirect back reach these signed out.
  it("lets a signed-out visitor through OTG's start and callback paths", () => {
    expect(isPublicPath("/auth/otg/start")).toBe(true);
    expect(isPublicPath("/auth/otg/callback")).toBe(true);
    expect(isPublicPath("/auth/otg/other")).toBe(false);
  });
});

describe("the meeting assistant's privacy notice", () => {
  // Someone without an account has to be able to read it too.
  it("opens without a sign-in", () => {
    expect(isPublicPath(RECORDING_NOTICE_PATH)).toBe(true);
  });
});

describe("attendance links", () => {
  it("puts a code's token under /attend and recognizes only that page", () => {
    expect(attendancePath("Ab_-9")).toBe("/attend/Ab_-9");
    expect(attendancePath("a/b")).toBe("/attend/a%2Fb");
    expect(isAttendancePath("/attend/Ab_-9")).toBe(true);
    expect(isAttendancePath("/attend")).toBe(false);
    expect(isAttendancePath("/attendance/x")).toBe(false);
    expect(isPublicPath("/attend/Ab_-9")).toBe(false);
  });
});

describe("notification settings", () => {
  // The List-Unsubscribe header of every notification e-mail links here, so it must ask for a sign-in.
  it("needs a sign-in and comes back after it", () => {
    expect(NOTIFICATION_SETTINGS_PATH).toBe("/settings/notifications");
    expect(isPublicPath(NOTIFICATION_SETTINGS_PATH)).toBe(false);
    expect(loginPathFor(NOTIFICATION_SETTINGS_PATH)).toBe(
      "/login?next=%2Fsettings%2Fnotifications",
    );
  });

  it("is kept by the phone login next to attendance links, and nothing else is", () => {
    expect(phoneLoginKeepsNext(NOTIFICATION_SETTINGS_PATH)).toBe(true);
    expect(phoneLoginKeepsNext("/attend/Ab_-9")).toBe(true);
    expect(phoneLoginKeepsNext("/settings")).toBe(false);
    expect(phoneLoginKeepsNext("/settings/notifications/x")).toBe(false);
    for (const nearMiss of [
      "/settings/notifications/",
      "/settings/notifications?x=1",
      "/settings%2Fnotifications",
      "/Settings/Notifications",
    ]) {
      expect(phoneLoginKeepsNext(nearMiss)).toBe(false);
    }
    expect(phoneLoginKeepsNext("/dashboard")).toBe(false);
  });
});
