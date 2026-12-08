import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useFollowLatest } from "@/hooks/use-follow-latest";

type Props = { threadKey: string; newestId?: string; newestIsOwn?: boolean };

function Thread({ threadKey, newestId, newestIsOwn = false }: Props) {
  const { ref, onScroll } = useFollowLatest<HTMLDivElement>({
    threadKey,
    newestId,
    newestIsOwn,
  });
  return <div ref={ref} onScroll={onScroll} data-testid="thread" />;
}

/** A 1000px tall thread in a 300px window, scrolled to `top`. */
function sized(element: HTMLElement, top: number) {
  Object.defineProperty(element, "scrollHeight", {
    configurable: true,
    value: 1000,
  });
  Object.defineProperty(element, "clientHeight", {
    configurable: true,
    value: 300,
  });
  element.scrollTop = top;
}

function thread() {
  return screen.getByTestId("thread");
}

describe("useFollowLatest", () => {
  it("jumps to the newest message when a thread opens", () => {
    const { rerender } = render(<Thread threadKey="r1" newestId="m1" />);
    sized(thread(), 0);

    rerender(<Thread threadKey="r2" newestId="m9" />);

    expect(thread().scrollTop).toBe(1000);
  });

  it("follows a new message while the reader is near the bottom", () => {
    const { rerender } = render(<Thread threadKey="r1" newestId="m1" />);
    sized(thread(), 640);
    fireEvent.scroll(thread());

    rerender(<Thread threadKey="r1" newestId="m2" />);

    expect(thread().scrollTop).toBe(1000);
  });

  it("leaves a reader of older messages where they are", () => {
    const { rerender } = render(<Thread threadKey="r1" newestId="m1" />);
    sized(thread(), 100);
    fireEvent.scroll(thread());

    rerender(<Thread threadKey="r1" newestId="m2" />);

    expect(thread().scrollTop).toBe(100);
  });

  it("always shows the reader's own new message", () => {
    const { rerender } = render(<Thread threadKey="r1" newestId="m1" />);
    sized(thread(), 100);
    fireEvent.scroll(thread());

    rerender(<Thread threadKey="r1" newestId="m2" newestIsOwn />);

    expect(thread().scrollTop).toBe(1000);
  });

  it("jumps again when the same thread comes into view", () => {
    const { rerender } = render(<Thread threadKey="r1:false" newestId="m1" />);
    sized(thread(), 100);
    fireEvent.scroll(thread());

    rerender(<Thread threadKey="r1:true" newestId="m1" />);

    expect(thread().scrollTop).toBe(1000);
  });

  it("does not move the reader when only the viewer behind the newest message becomes known", () => {
    const { rerender } = render(<Thread threadKey="r1" newestId="m1" />);
    sized(thread(), 100);
    fireEvent.scroll(thread());

    rerender(<Thread threadKey="r1" newestId="m1" newestIsOwn />);

    expect(thread().scrollTop).toBe(100);
  });
});
