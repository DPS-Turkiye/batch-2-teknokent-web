import {
  MentorshipRequestMessageType,
  type MentorshipRequest,
  type RequestMessage,
} from "@/interfaces/mentorship-request";
import {
  mentorshipThreads,
  type MentorshipThread,
  type MessagingRole,
} from "@/lib/mentorship-messages";

/** The chat these requests make: every one from the same mentor and requester. */
export function chatThread(
  role: MessagingRole,
  ...requests: [MentorshipRequest, ...MentorshipRequest[]]
): MentorshipThread {
  const [thread, ...others] = mentorshipThreads(
    requests,
    role,
    requests[0].requesterId,
  );
  if (!thread || others.length) throw new Error("not one chat");
  return thread;
}

/** A message by the mentor, or by the mentee when they are named as its author. */
export function chatMessage(
  id: string,
  createdAt: string,
  overrides: Partial<RequestMessage> = {},
): RequestMessage {
  return {
    id,
    authorId: "mentor-1",
    authorName: "Barış Öztürk",
    messageType: MentorshipRequestMessageType.MentorMessage,
    body: `Mesaj ${id}`,
    createdAt,
    ...overrides,
  };
}
