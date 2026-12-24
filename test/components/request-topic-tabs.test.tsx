import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RequestTopicTabs } from "@/components/request-topic-tabs";
import type { TopicTab } from "@/lib/mentorship-messages";

const ACCENT = { strong: "#26a4ff", soft: "#f2f8fc" };

function tab(id: string, overrides: Partial<TopicTab> = {}): TopicTab {
  return { id, label: id, unreadCount: 0, isCurrent: false, ...overrides };
}

describe("RequestTopicTabs", () => {
  it("offers a tab per topic, with the open one marked and the unread counted", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn<(id: string) => void>();
    render(
      <RequestTopicTabs
        topics={[
          tab("Strateji", { isCurrent: true }),
          tab("Yatırım", { unreadCount: 2 }),
        ]}
        accent={ACCENT}
        onSelect={onSelect}
      />,
    );

    const tabs = within(screen.getByRole("navigation", { name: "Konular" }));
    expect(tabs.getByRole("button", { name: "Strateji" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    const funding = tabs.getByRole("button", {
      name: "Yatırım 2 okunmamış mesaj",
    });
    expect(funding).not.toHaveAttribute("aria-current");

    await user.click(funding);
    expect(onSelect).toHaveBeenCalledWith("Yatırım");
  });

  it("stays away while the chat has a single topic", () => {
    render(
      <RequestTopicTabs
        topics={[tab("Strateji", { isCurrent: true })]}
        accent={ACCENT}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("brings the open topic into view among many", () => {
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
    render(
      <RequestTopicTabs
        topics={Array.from({ length: 19 }, (_, index) =>
          tab(`Konu ${String(index)}`, { isCurrent: index === 18 }),
        )}
        accent={ACCENT}
        onSelect={vi.fn()}
      />,
    );

    expect(scrolled.mock.contexts).toEqual([
      screen.getByRole("button", { name: "Konu 18" }),
    ]);
    scrolled.mockRestore();
  });
});
