/**
 * Tracks whether the backend is currently reachable, for the global
 * "Can't reach NEXUS servers" banner (PRD §10.1). The fetch wrapper reports every outcome;
 * the banner subscribes. A tiny external store — no state library (ARCHITECTURE.md §2.2).
 */

type Listener = () => void;

let reachable = true;
const listeners = new Set<Listener>();
const retryListeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function reportServerReachable(): void {
  if (!reachable) {
    reachable = true;
    emit();
  }
}

export function reportServerUnreachable(): void {
  if (reachable) {
    reachable = false;
    emit();
  }
}

export function isServerReachable(): boolean {
  return reachable;
}

export function subscribeReachability(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Data hooks in an error state register here so the banner's Retry button re-runs every
 * failed request on the page at once.
 */
export function onRetryRequested(listener: Listener): () => void {
  retryListeners.add(listener);
  return () => {
    retryListeners.delete(listener);
  };
}

/**
 * Re-runs every registered failed request. With nothing to retry, the banner is cleared
 * optimistically; the next failing call shows it again.
 */
export function requestRetryAll(): void {
  if (retryListeners.size === 0) {
    reportServerReachable();
    return;
  }
  for (const listener of [...retryListeners]) {
    listener();
  }
}
