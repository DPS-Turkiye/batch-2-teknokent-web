"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A menu pill that opens a list of pages. The list closes on Escape (with focus back on the pill), on a click
 * or a focus move outside it, and when the route changes.
 */
export function useNavGroupMenu(pathname: string) {
  const [open, setOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState(pathname);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Closing during render rather than in an effect keeps the old list from flashing on the new page.
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      // Hand focus back only when it was in the menu (or nowhere), never pull it out of something else.
      const focused = document.activeElement;
      if (
        !focused ||
        focused === document.body ||
        rootRef.current?.contains(focused)
      ) {
        buttonRef.current?.focus();
      }
    };
    const closeIfOutside = (event: Event) => {
      if (
        event.target instanceof Node &&
        rootRef.current?.contains(event.target)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", closeIfOutside);
    document.addEventListener("focusin", closeIfOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", closeIfOutside);
      document.removeEventListener("focusin", closeIfOutside);
    };
  }, [open]);

  return {
    rootRef,
    buttonRef,
    open,
    toggle: () => {
      setOpen((value) => !value);
    },
    close: () => {
      setOpen(false);
    },
  };
}
