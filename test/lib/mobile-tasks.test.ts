import { describe, expect, it } from "vitest";

import { ActionItemStatus } from "@/interfaces/action-item";
import { ProgramCalendarEntryKind } from "@/interfaces/coordinator-program";
import { MentorshipRequestStatus } from "@/interfaces/mentorship-request";
import { MobileTaskSource, MobileTaskTone } from "@/interfaces/mobile";
import { UserRole } from "@/interfaces/session";
import type { ProcessAssignment } from "@/interfaces/startup-process";
import {
  collectTasks,
  completedTasks,
  dueLabel,
  groupOpenTasks,
  meetingFeedbackTask,
  processTask,
} from "@/lib/mobile-tasks";
import {
  menteeActionItemFixture,
  menteeMeetingFixture,
  menteeRequestFixture,
} from "@test/fixtures/mentee-home";
import { processPhase } from "@test/fixtures/startup-process";
import { mobileTexts } from "@test/mobile-texts";

// Wednesday 23 September 2026.
const TODAY = new Date(2026, 8, 23, 12, 0);
const TR = mobileTexts("tr");
const EN = mobileTexts("en");

const REQUEST = menteeRequestFixture({
  id: "r1",
  status: MentorshipRequestStatus.Accepted,
  mentorName: "Nihan Öztürk",
  supportArea: "Ürün stratejisi",
});

function assignment(
  overrides: Partial<ProcessAssignment> = {},
): ProcessAssignment {
  return {
    id: "p1",
    roundId: null,
    phaseId: null,
    title: "Finansal model",
    description: null,
    status: ActionItemStatus.Open,
    dueDate: "2026-10-10",
    submissionDocumentId: null,
    submissionFilename: null,
    createdByName: "Burcu Şen",
    createdByRole: null,
    createdAt: "2026-09-01T10:00:00Z",
    programAssignmentId: null,
    fileRequired: true,
    replaceable: false,
    gradeScore: null,
    gradeNote: null,
    gradedByName: null,
    gradedAt: null,
    ...overrides,
  };
}

const RATING_MEETING = menteeMeetingFixture({
  id: "m1",
  mentorName: "Leyla Aksoy",
  agenda: "Yatırımcı sunumu",
});

const TASKS = collectTasks(
  {
    actionItemsByRequest: [
      {
        request: REQUEST,
        items: [
          menteeActionItemFixture({
            id: "late",
            title: "Notları özetle",
            dueDate: "2026-09-22",
          }),
          menteeActionItemFixture({
            id: "now",
            title: "Pitch deck",
            dueDate: "2026-09-23",
          }),
          menteeActionItemFixture({
            id: "week",
            title: "Rakip analizi",
            dueDate: "2026-09-25",
          }),
          menteeActionItemFixture({
            id: "done",
            title: "Eski görev",
            status: ActionItemStatus.Completed,
          }),
          menteeActionItemFixture({
            id: "gone",
            title: "İptal",
            status: ActionItemStatus.Cancelled,
          }),
          menteeActionItemFixture({ id: "p1", title: "Aynı süreç görevi" }),
        ],
      },
    ],
    assignments: [assignment()],
    deadlines: [
      {
        id: "e1",
        programId: "prog",
        programName: "METU Stars 2026",
        title: "Ara rapor teslimi",
        kind: ProgramCalendarEntryKind.Deadline,
        startsAt: new Date(2026, 8, 25, 23, 59).toISOString(),
        endsAt: null,
        description: null,
        plan: null,
      },
      {
        id: "e2",
        programId: "prog",
        programName: "METU Stars 2026",
        title: "Atölye",
        kind: ProgramCalendarEntryKind.Event,
        startsAt: new Date(2026, 8, 24, 10, 0).toISOString(),
        endsAt: null,
        description: null,
        plan: null,
      },
    ],
    feedbackMeetings: [RATING_MEETING],
    viewerId: "mentee-1",
  },
  TODAY,
  TR,
);

describe("dueLabel", () => {
  it("names nearby days and dates the rest", () => {
    expect(dueLabel(new Date(2026, 8, 22), TODAY, TR)).toBe("Dün");
    expect(dueLabel(new Date(2026, 8, 23), TODAY, TR)).toBe("Bugün");
    expect(dueLabel(new Date(2026, 8, 24), TODAY, TR)).toBe("Yarın");
    expect(dueLabel(new Date(2026, 8, 25), TODAY, TR)).toBe("25 Eylül");
    expect(dueLabel(null, TODAY, TR)).toBe("Tarih yok");
  });

  it("names them in English", () => {
    expect(dueLabel(new Date(2026, 8, 22), TODAY, EN)).toBe("Yesterday");
    expect(dueLabel(new Date(2026, 8, 24), TODAY, EN)).toBe("Tomorrow");
    expect(dueLabel(new Date(2026, 8, 25), TODAY, EN)).toBe("September 25");
    expect(dueLabel(null, TODAY, EN)).toBe("No date");
  });
});

describe("collectTasks", () => {
  it("keeps open and done tasks, drops cancelled ones, events and process duplicates", () => {
    expect(TASKS.map((task) => task.title)).toEqual([
      "Notları özetle",
      "Pitch deck",
      "Rakip analizi",
      "Eski görev",
      "Finansal model",
      "Ara rapor teslimi",
      "Toplantıyı değerlendir",
    ]);
  });

  it("describes a mentorship task by its mentor and links the chat", () => {
    const late = TASKS[0]!;

    expect(late).toMatchObject({
      source: MobileTaskSource.Mentorship,
      meta: "Dün · Nihan Öztürk",
      tone: MobileTaskTone.Overdue,
      chips: ["Ürün stratejisi mentorluğu"],
      chatHref: "/m/messages/mentorship/r1",
    });
  });

  it("sends a process task to the web, opened on that Ödev", () => {
    const process = TASKS.find(
      (task) => task.source === MobileTaskSource.Process,
    );

    expect(process?.webHref).toBe("/startup/process?assignment=p1&web=1");
    expect(process?.chatHref).toBeNull();
  });

  it("labels a process task with who set it and its phase, as home does", () => {
    const task = processTask(
      assignment({ createdByRole: UserRole.Coordinator, phaseId: "ph-1" }),
      TODAY,
      TR,
      [processPhase("ph-1", "Doğrulama")],
    );

    expect(task.chips).toEqual(["Program ödevi", "Doğrulama"]);
  });

  it("leaves the phase out of a process task no phase covers", () => {
    const task = processTask(
      assignment({ createdByRole: UserRole.Mentor }),
      TODAY,
      EN,
    );

    expect(task.chips).toEqual(["Mentor assignment"]);
  });
});

describe("groupOpenTasks and completedTasks", () => {
  it("groups by urgency and keeps program deadlines apart", () => {
    const groups = groupOpenTasks(TASKS, TODAY, TR.t);

    expect(
      groups.map((group) => [
        group.label,
        group.tasks.map((task) => task.title),
      ]),
    ).toEqual([
      ["Gecikmiş", ["Notları özetle"]],
      ["Bugün", ["Pitch deck"]],
      ["Bu hafta", ["Rakip analizi"]],
      ["Daha sonra", ["Finansal model"]],
      ["Değerlendirmeler", ["Toplantıyı değerlendir"]],
      ["Program", ["Ara rapor teslimi"]],
    ]);
    expect(groups[0]?.urgent).toBe(true);
    expect(
      groupOpenTasks(TASKS, TODAY, EN.t).map((group) => group.label),
    ).toEqual(["Overdue", "Today", "This week", "Later", "Ratings", "Program"]);
  });

  it("lists the completed ones separately", () => {
    expect(completedTasks(TASKS).map((task) => task.title)).toEqual([
      "Eski görev",
    ]);
  });
});

describe("meetingFeedbackTask", () => {
  it("is due when the meeting ended and is rated on the web", () => {
    const task = meetingFeedbackTask(RATING_MEETING, TODAY, TR);

    expect(task.source).toBe(MobileTaskSource.Feedback);
    expect(task.meta).toBe("15 Eylül · Leyla Aksoy");
    expect(task.chips).toEqual(["Yatırımcı sunumu"]);
    expect(task.webHref).toBe("/meetings/research/feedback?id=m1&web=1");
    expect(meetingFeedbackTask(RATING_MEETING, TODAY, EN)).toMatchObject({
      title: "Rate the meeting",
      meta: "September 15 · Leyla Aksoy",
    });
  });
});
