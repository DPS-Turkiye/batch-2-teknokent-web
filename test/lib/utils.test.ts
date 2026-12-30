import { afterEach, describe, expect, it, vi } from "vitest";

import {
  calendarDay,
  chatTimeLabel,
  dayPart,
  distinctBy,
  errorMessage,
  foldSearchText,
  formatFileSize,
  formatLongDate,
  formatShortDate,
  formatTime,
  httpUrlOrNull,
  isAdminArea,
  isUuid,
  matchesPersonName,
  minutesOfDay,
  splitFullName,
} from "@/lib/utils";

describe("dayPart", () => {
  it("follows the time of day", () => {
    expect(dayPart(new Date(2026, 8, 14, 9))).toBe("morning");
    expect(dayPart(new Date(2026, 8, 14, 14))).toBe("afternoon");
    expect(dayPart(new Date(2026, 8, 14, 21))).toBe("evening");
    expect(dayPart(new Date(2026, 8, 14, 3))).toBe("evening");
  });
});

describe("formatLongDate", () => {
  it("writes the day, the Turkish month name and the year", () => {
    expect(formatLongDate("2026-09-02T12:00:00Z")).toBe("2 Eylül 2026");
  });

  it("writes the English month name in English", () => {
    expect(formatLongDate("2026-09-02T12:00:00Z", "en")).toBe(
      "September 2, 2026",
    );
  });
});

describe("formatShortDate", () => {
  it("writes the day, the short Turkish month and the year", () => {
    expect(formatShortDate("2026-09-12T12:00:00Z")).toBe("12 Eyl 2026");
  });
});

describe("calendarDay", () => {
  it("keeps a calendar day on the same day in any time zone", () => {
    const day = calendarDay("2026-09-15");
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([
      2026, 8, 15,
    ]);
  });
});

describe("errorMessage", () => {
  it("returns the thrown message when there is one", () => {
    expect(errorMessage(new Error("Kota doldu."), "fallback")).toBe(
      "Kota doldu.",
    );
  });

  it("falls back when what was thrown is not an Error", () => {
    expect(errorMessage("boom", "Kaydedilemedi.")).toBe("Kaydedilemedi.");
  });
});

describe("formatFileSize", () => {
  it("shows files under a megabyte in kilobytes, never as 0.00 MB", () => {
    expect(formatFileSize(3_300)).toBe("3 KB");
    expect(formatFileSize(200)).toBe("1 KB");
    expect(formatFileSize(300 * 1024)).toBe("300 KB");
  });

  it("shows larger files in megabytes with one decimal", () => {
    expect(formatFileSize(2.34 * 1024 * 1024)).toBe("2.3 MB");
    expect(formatFileSize(10 * 1024 * 1024)).toBe("10 MB");
  });
});

describe("httpUrlOrNull", () => {
  it("keeps http and https links and refuses anything else", () => {
    expect(httpUrlOrNull(" https://www.linkedin.com/in/ada ")).toBe(
      "https://www.linkedin.com/in/ada",
    );
    expect(httpUrlOrNull("http://example.com")).toBe("http://example.com");
    expect(httpUrlOrNull("javascript:alert(1)")).toBeNull();
    expect(httpUrlOrNull("linkedin.com/in/ada")).toBeNull();
    expect(httpUrlOrNull("")).toBeNull();
    expect(httpUrlOrNull(null)).toBeNull();
  });
});

describe("isUuid", () => {
  it("accepts backend ids and nothing that could change a URL path", () => {
    expect(isUuid("00000000-0000-0000-0000-0000000000AB")).toBe(true);
    expect(isUuid("..")).toBe(false);
    expect(isUuid("00000000-0000-0000-0000-000000000001/../x")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});

describe("isAdminArea", () => {
  it("is true only inside the admin frame", () => {
    expect(isAdminArea("/admin/users/u1")).toBe(true);
    expect(isAdminArea("/coordinator/people/u1")).toBe(false);
    expect(isAdminArea("/administration")).toBe(false);
    expect(isAdminArea(null)).toBe(false);
  });
});

describe("distinctBy", () => {
  it("keeps the first of each key, in order, with the key alongside", () => {
    expect(distinctBy(["b", "a", "b"], (item) => item)).toEqual([
      { key: "b", item: "b" },
      { key: "a", item: "a" },
    ]);
  });
});

describe("splitFullName", () => {
  it("keeps the last word as the surname", () => {
    expect(splitFullName("  Ayşe Nur   Yılmaz ")).toEqual({
      firstName: "Ayşe Nur",
      lastName: "Yılmaz",
    });
  });

  it("takes a single word as the first name", () => {
    expect(splitFullName("Ayşe")).toEqual({ firstName: "Ayşe", lastName: "" });
    expect(splitFullName("")).toEqual({ firstName: "", lastName: "" });
  });
});

describe("formatTime", () => {
  it("gives the short time of an instant", () => {
    expect(formatTime("2026-11-12T11:05:00Z", "tr")).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe("minutesOfDay", () => {
  it("counts minutes since midnight of an HH:mm time", () => {
    expect(minutesOfDay("00:00")).toBe(0);
    expect(minutesOfDay("09:30")).toBe(570);
    expect(minutesOfDay("23:59")).toBe(1439);
  });
});

describe("person name search", () => {
  it("folds case and Turkish letters the way the backend does", () => {
    expect(foldSearchText("  Çağrı   ÖZTÜRK ")).toBe("cagri ozturk");
    expect(foldSearchText("İpek IŞIK")).toBe("ipek isik");
    expect(foldSearchText("Şule Gülşen Kâmil")).toBe("sule gulsen kamil");
  });

  // The same cases as the backend's NameSearchTest, so the two folds cannot drift apart.
  it("folds like the backend, Unicode spaces included", () => {
    expect(foldSearchText("Çağrı\u00A0Yılmaz")).toBe("cagri yilmaz");
    expect(foldSearchText("\u3000İLKER\u2003ışık\uFEFF")).toBe("ilker isik");
    expect(foldSearchText("Gökçe\tÜNAL")).toBe("gokce unal");
  });

  it("matches when every word appears in the name, with or without Turkish letters", () => {
    expect(matchesPersonName("Çağrı Yılmaz", "cagri")).toBe(true);
    expect(matchesPersonName("Cagri Yilmaz", "ÇAĞRI")).toBe(true);
    expect(matchesPersonName("Çağrı Yılmaz", "yıl çağ")).toBe(true);
    expect(matchesPersonName("İrem Işık", "irem isik")).toBe(true);
    expect(matchesPersonName("Çağrı Yılmaz", "çağrı demir")).toBe(false);
  });

  it("matches nothing for a blank query", () => {
    expect(matchesPersonName("Çağrı Yılmaz", "   ")).toBe(false);
  });
});

describe("chatTimeLabel", () => {
  afterEach(() => vi.useRealTimers());

  it("names the day of a message once it is not from today", () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 30, 12) });
    const label = (day: Date) => chatTimeLabel(day.toISOString(), "tr");

    expect(label(new Date(2026, 11, 30, 9, 5))).toBe("09:05");
    expect(label(new Date(2026, 11, 29, 16, 20))).toBe("Dün");
    expect(label(new Date(2026, 10, 28, 17, 15))).toBe("28 Kas");
  });
});
