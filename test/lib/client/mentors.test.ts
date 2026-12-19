import { beforeEach, describe, expect, it, vi } from "vitest";

import { backendHttp } from "@/lib/client/backend-http";
import { bookMentorSlot, getMentors } from "@/lib/client/mentors";
import { mentorProfile } from "@test/fixtures/mentors";

vi.mock("@/lib/client/backend-http", async () =>
  (await import("@test/mocks/backend-http")).backendHttpMock(),
);

describe("getMentors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the approved mentor directory from the BFF", async () => {
    vi.mocked(backendHttp.get).mockResolvedValue({
      status: 200,
      data: [mentorProfile],
    });

    await expect(getMentors()).resolves.toEqual([mentorProfile]);
    expect(backendHttp.get).toHaveBeenCalledWith("/api/mentors");
  });
});

describe("bookMentorSlot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("books the mentor's open time and returns the confirmed meeting", async () => {
    const payload = { slotId: "slot/1", topic: "Ürün", note: "Not" };
    vi.mocked(backendHttp.post).mockResolvedValue({
      status: 201,
      data: { id: "meeting-1", instantBooking: true },
    });

    await expect(bookMentorSlot("mentor/1", payload)).resolves.toEqual({
      id: "meeting-1",
      instantBooking: true,
    });
    expect(backendHttp.post).toHaveBeenCalledWith(
      "/api/mentors/mentor%2F1/instant-bookings",
      payload,
    );
  });

  it("passes on a refusal with its code", async () => {
    vi.mocked(backendHttp.post).mockResolvedValue({
      status: 409,
      data: {
        message: "Bu mentor doğrudan rezervasyonu kapattı.",
        code: "INSTANT_BOOKING_OFF",
      },
    });

    await expect(
      bookMentorSlot("mentor-1", { slotId: "s", topic: "Ürün", note: "Not" }),
    ).rejects.toMatchObject({ status: 409, code: "INSTANT_BOOKING_OFF" });
  });
});
