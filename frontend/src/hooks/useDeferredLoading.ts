"use client";

import { useEffect, useState } from "react";

/** DESIGN.md §8.2: show loading UI only after 300 ms, then keep it for at least 500 ms. */
export const LOADING_SHOW_DELAY_MS = 300;
export const LOADING_MIN_VISIBLE_MS = 500;

export function useDeferredLoading(isLoading: boolean): boolean {
  const [visible, setVisible] = useState(false);
  const [shownAt, setShownAt] = useState<number | null>(null);

  useEffect(() => {
    if (isLoading && !visible) {
      const timer = setTimeout(() => {
        setVisible(true);
        setShownAt(Date.now());
      }, LOADING_SHOW_DELAY_MS);
      return () => clearTimeout(timer);
    }
    if (!isLoading && visible) {
      const elapsed = shownAt === null ? LOADING_MIN_VISIBLE_MS : Date.now() - shownAt;
      const timer = setTimeout(
        () => {
          setVisible(false);
          setShownAt(null);
        },
        Math.max(LOADING_MIN_VISIBLE_MS - elapsed, 0),
      );
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isLoading, visible, shownAt]);

  return visible;
}
