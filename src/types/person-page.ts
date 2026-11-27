import type { MentorshipRequestStatus } from "@/interfaces/mentorship-request";

/** One row of "Sana gönderdiği talepler" on the person page. */
export type PersonRequestRow = {
  id: string;
  supportArea: string;
  status: MentorshipRequestStatus;
  createdAt: string;
  href: string;
  topic: string;
  date: string;
};
