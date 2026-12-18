import { beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingCapPeriod, Weekday } from "@/interfaces/mentor";
import { backendHttp } from "@/lib/client/backend-http";
import {
  confirmAvailabilityWeek,
  createAvailabilityRule,
  deleteAvailabilityRule,
  dismissAvailabilityWeek,
  getAvailabilityRules,
  getAvailabilitySettings,
  getAvailabilityWeek,
  getMeetingCap,
  getRequestPause,
  updateAvailabilitySettings,
  updateMeetingCap,
  updateRequestPause,
} from "@/lib/client/mentor-profile";
import { createAxiosResponse } from "@test/fixtures/axios-response";
import {
  itSendsEachClientCall,
  type ClientCall,
} from "@test/fixtures/client-calls";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

const RULES = "/api/mentors/user%2F1/availability-rules";
const SETTINGS = "/api/mentors/user%2F1/availability-settings";
const WEEK = "/api/mentors/user%2F1/availability-week";
const PAUSE = "/api/mentors/user%2F1/request-pause";
const CAP = "/api/mentors/user%2F1/meeting-cap";
const rule = {
  dayOfWeek: Weekday.Monday,
  startTime: "09:00",
  endTime: "12:00",
  slotMinutes: 30,
};
const settings = {
  rules: [rule],
  exceptions: [],
  menteeCapacity: 3,
  defaultMeetingDurationMinutes: 45,
  meetingBufferMinutes: 15,
};

const calls: ClientCall[] = [
  {
    title: "getRequestPause reads whether new requests are paused",
    call: () => getRequestPause(),
    method: "get",
    args: [PAUSE],
  },
  {
    title: "updateRequestPause turns new requests off",
    call: () => updateRequestPause({ paused: true }),
    method: "put",
    args: [PAUSE, { paused: true }],
  },
  {
    title: "getMeetingCap reads the mentor's own meeting cap",
    call: () => getMeetingCap(),
    method: "get",
    args: [CAP],
  },
  {
    title: "updateMeetingCap sets at most two meetings a week",
    call: () => updateMeetingCap({ limit: 2, period: MeetingCapPeriod.Week }),
    method: "put",
    args: [CAP, { limit: 2, period: MeetingCapPeriod.Week }],
  },
  {
    title: "getAvailabilityRules lists the weekly rules",
    call: () => getAvailabilityRules(),
    method: "get",
    args: [RULES],
  },
  {
    title: "getAvailabilitySettings reads the booking settings",
    call: () => getAvailabilitySettings(),
    method: "get",
    args: [SETTINGS],
  },
  {
    title: "updateAvailabilitySettings saves on the session with no token",
    call: () => updateAvailabilitySettings(settings),
    method: "put",
    args: [SETTINGS, settings, undefined],
  },
  {
    title: "updateAvailabilitySettings attaches the bearer token when given",
    call: () => updateAvailabilitySettings(settings, "id-token"),
    method: "put",
    args: [
      SETTINGS,
      settings,
      { headers: { Authorization: "Bearer id-token" } },
    ],
  },
  {
    title: "getAvailabilityWeek reads this week's check",
    call: () => getAvailabilityWeek(),
    method: "get",
    args: [WEEK],
  },
  {
    title: "confirmAvailabilityWeek confirms this week's times",
    call: () => confirmAvailabilityWeek(),
    method: "post",
    args: [`${WEEK}/confirm`],
  },
  {
    title: "dismissAvailabilityWeek puts this week's prompt away",
    call: () => dismissAvailabilityWeek(),
    method: "post",
    args: [`${WEEK}/dismiss`],
  },
  {
    title: "createAvailabilityRule posts the rule",
    call: () => createAvailabilityRule(rule),
    method: "post",
    args: [RULES, rule],
  },
  {
    title: "deleteAvailabilityRule deletes the encoded rule",
    call: () => deleteAvailabilityRule("rule/1"),
    method: "delete",
    args: [`${RULES}/rule%2F1`],
    returnsNothing: true,
  },
];

describe("mentor profile client (availability rules and settings)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  itSendsEachClientCall(calls, backendHttp);
});

it("reads a missing request-pause setting as nothing to pause", async () => {
  vi.mocked(backendHttp.get).mockResolvedValue(
    createAxiosResponse({ message: "No static resource" }, 404),
  );

  await expect(getRequestPause()).resolves.toBeNull();
});

it("reads a meeting cap the backend does not know yet as nothing to show", async () => {
  vi.mocked(backendHttp.get).mockResolvedValue(
    createAxiosResponse({ message: "No static resource" }, 404),
  );

  await expect(getMeetingCap()).resolves.toBeNull();
});
