import type { InternalAxiosRequestConfig } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  PeerDocumentVisibility,
  PeerEvidenceType,
} from "@/interfaces/peer-mentor-documents";
import {
  ProfileAnalysisType,
  ProfileOcrMode,
} from "@/interfaces/profile-analysis";
import { DocumentKind } from "@/interfaces/startup-document";
import { deleteUserAccount } from "@/lib/client/admin-users";
import { backendHttp } from "@/lib/client/backend-http";
import {
  listDocuments,
  uploadDocument,
  uploadDocumentWithProgress,
} from "@/lib/client/documents";
import {
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerPushToken,
  saveNotificationPreferences,
  unregisterPushToken,
} from "@/lib/client/notifications";
import { uploadPeerMentorDocument } from "@/lib/client/peer-mentor-documents";
import {
  parseCv,
  parseStoredCv,
  uploadProfileAnalysis,
} from "@/lib/client/profile-analysis";
import { getSelfDeletionOptions } from "@/lib/client/self-deletion";
import { itemAt } from "@test/fixtures/list-assertions";

type TabUser = { uid: string; getIdToken: () => Promise<string> };

const tab = vi.hoisted((): { user: TabUser | null } => ({ user: null }));

// Firebase itself, not our wrapper: an e-mail sign-in is kept per tab, so a second tab restores nobody.
vi.mock("@/lib/firebase/client", () => ({
  firebaseAuth: () => ({
    get currentUser() {
      return tab.user;
    },
    authStateReady: () => Promise.resolve(),
  }),
}));

const sent: InternalAxiosRequestConfig[] = [];

beforeEach(() => {
  sent.length = 0;
  tab.user = null;
  // The API, answering a signed-in browser on its session cookie.
  backendHttp.defaults.adapter = (config) => {
    sent.push(config);
    return Promise.resolve({
      config,
      data: [],
      headers: {},
      status: 200,
      statusText: "OK",
    });
  };
});

const file = new File(["%PDF"], "cv.pdf", { type: "application/pdf" });
const preferences = {
  messages: true,
  meetingReminders: true,
  meetingChanges: true,
  newTasks: true,
  taskDeadlines: true,
  startupActivity: true,
};

const CALLS: [string, string, string, () => Promise<unknown>][] = [
  ["the bell's list", "get", "/api/notifications", getNotifications],
  [
    "marking one read",
    "patch",
    "/api/notifications/n-1/read",
    () => markNotificationRead("n-1"),
  ],
  [
    "marking all read",
    "patch",
    "/api/notifications/read-all",
    markAllNotificationsRead,
  ],
  [
    "deleting a notification",
    "delete",
    "/api/notifications/n-1",
    () => deleteNotification("n-1"),
  ],
  [
    "reading the preferences",
    "get",
    "/api/notifications/preferences",
    getNotificationPreferences,
  ],
  [
    "saving the preferences",
    "put",
    "/api/notifications/preferences",
    () => saveNotificationPreferences(preferences),
  ],
  [
    "turning push on",
    "post",
    "/api/notifications/push-tokens",
    () => registerPushToken("fcm"),
  ],
  [
    "turning push off",
    "delete",
    "/api/notifications/push-tokens",
    () => unregisterPushToken("fcm"),
  ],
  [
    "uploading a document",
    "post",
    "/api/documents",
    () => uploadDocument(file, DocumentKind.Cv),
  ],
  [
    "uploading with progress",
    "post",
    "/api/documents",
    () => uploadDocumentWithProgress(file, DocumentKind.Homework, {}),
  ],
  [
    "uploading a peer-mentor document",
    "post",
    "/api/peer-mentoring/profile/documents",
    () =>
      uploadPeerMentorDocument(
        file,
        PeerEvidenceType.Cv,
        PeerDocumentVisibility.Profile,
      ),
  ],
  [
    "importing the startup profile",
    "post",
    "/api/profile-analyses",
    () =>
      uploadProfileAnalysis({
        file,
        ocrMode: ProfileOcrMode.Auto,
        profileType: ProfileAnalysisType.Startup,
        consentAccepted: true,
      }),
  ],
  [
    "reading a new CV",
    "post",
    "/api/profile-analyses/preview",
    () => parseCv(file, true),
  ],
  [
    "reading a stored CV",
    "post",
    "/api/profile-analyses/preview/documents/d-1",
    () => parseStoredCv("d-1", true),
  ],
  ["listing the stored CV", "get", "/api/documents", () => listDocuments()],
  [
    "what may be deleted",
    "get",
    "/api/me/deletion",
    () => getSelfDeletionOptions(),
  ],
  [
    "an admin deleting a user",
    "post",
    "/api/admin/users/u-1/delete",
    () => deleteUserAccount("u-1", "a@example.test"),
  ],
];

describe("a second tab: the API's session cookie, no Firebase sign-in", () => {
  it.each(CALLS)(
    "%s goes out on the session cookie",
    async (_name, method, path, call) => {
      await call();

      expect(sent).toHaveLength(1);
      const request = itemAt(sent, 0);
      expect(request.method).toBe(method);
      expect(request.url?.split("?")[0]).toBe(path);
      expect(request.withCredentials).toBe(true);
      expect(request.headers.has("Authorization")).toBe(false);
    },
  );
});

const isNotificationCall = ([, , path]: (typeof CALLS)[number]) =>
  path.startsWith("/api/notifications");
const NOTIFICATION_CALLS = CALLS.filter(isNotificationCall);
// The last three are handed their token by the hook that calls them.
const OWN_TOKEN_CALLS = CALLS.slice(0, -3).filter(
  (call) => !isNotificationCall(call),
);

describe("the tab that signed in", () => {
  beforeEach(() => {
    tab.user = {
      uid: "uid-1",
      getIdToken: () => Promise.resolve("tab-token"),
    };
  });

  // The bell asks as soon as a page loads, before a login of someone else's left in the tab is dropped, and the
  // API trusts a token over its cookie.
  it.each(NOTIFICATION_CALLS)(
    "%s goes out on the session cookie, leaving the tab's token out",
    async (_name, _method, _path, call) => {
      await call();

      expect(itemAt(sent, 0).headers.has("Authorization")).toBe(false);
    },
  );

  it.each(OWN_TOKEN_CALLS)(
    "%s still carries its own token",
    async (_name, _method, _path, call) => {
      await call();

      expect(itemAt(sent, 0).headers.get("Authorization")).toBe(
        "Bearer tab-token",
      );
    },
  );
});
