"use client";

import { useSyncExternalStore } from "react";
import { isServerReachable, subscribeReachability } from "@/lib/api/reachability";

function subscribe(onChange: () => void): () => void {
  const unsubscribe = subscribeReachability(onChange);
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    unsubscribe();
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine && isServerReachable();
}

/** False while the browser is offline or the last API call could not reach the backend. */
export function useServerReachable(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, () => true);
}
