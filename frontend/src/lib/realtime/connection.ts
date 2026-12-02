import { Client, type IFrame, type StompSubscription } from "@stomp/stompjs";

/**
 * The browser's single STOMP connection (ARCHITECTURE.md §4.4, API.md §7.1, IMPLEMENTATION_PLAN
 * T17.1). Opened lazily by the first subscriber and closed when the last one leaves. Only public
 * data flows here; the client never sends application messages.
 */

export type RealtimeStatus =
  /** No page needs live updates, or no WebSocket URL is configured. */
  | "idle"
  | "connecting"
  | "connected"
  /** The link dropped; retrying with backoff. */
  | "reconnecting"
  /** Several attempts failed in a row — the backend looks unreachable. */
  | "offline";

/** API.md §7.1 client backoff: 1 s, 2 s, 5 s, then every 10 s. */
export const RECONNECT_DELAYS_MS: readonly number[] = [1_000, 2_000, 5_000, 10_000];
const STEADY_RECONNECT_DELAY_MS = 10_000;
/** API.md §7.1 heartbeats, both directions. */
export const HEARTBEAT_MS = 10_000;
/** Failed attempts in a row before the indicator says "Offline" instead of "Reconnecting…". */
export const OFFLINE_AFTER_FAILURES = 3;

export function reconnectDelay(failures: number): number {
  const index = Math.min(Math.max(failures - 1, 0), RECONNECT_DELAYS_MS.length - 1);
  return RECONNECT_DELAYS_MS[index] ?? STEADY_RECONNECT_DELAY_MS;
}

/** The parts of `@stomp/stompjs` `Client` used here, so tests can pass a fake. */
export interface StompClientLike {
  reconnectDelay: number;
  onConnect: (frame: IFrame) => void;
  onWebSocketClose: (event: CloseEvent) => void;
  onStompError: (frame: IFrame) => void;
  readonly connected: boolean;
  activate(): void;
  deactivate(): Promise<void>;
  subscribe(destination: string, callback: (message: { body: string }) => void): StompSubscription;
}

export type ClientFactory = (url: string) => StompClientLike;

const defaultFactory: ClientFactory = (url) =>
  new Client({
    brokerURL: url,
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    reconnectDelay: reconnectDelay(1),
  });

type MessageHandler = (body: string) => void;
type Listener = () => void;

interface Entry {
  readonly destination: string;
  readonly handler: MessageHandler;
  stomp: StompSubscription | null;
}

export interface RealtimeConnection {
  /** Returns the unsubscribe function. Safe to call before the connection is open. */
  subscribe(destination: string, handler: MessageHandler): () => void;
  getStatus(): RealtimeStatus;
  onStatusChange(listener: Listener): () => void;
  /** Called after a dropped link is restored — pages re-fetch `/map` and re-request routes. */
  onReconnect(listener: Listener): () => void;
}

export function createRealtimeConnection(
  url: string | undefined,
  factory: ClientFactory = defaultFactory,
): RealtimeConnection {
  const entries = new Set<Entry>();
  const statusListeners = new Set<Listener>();
  const reconnectListeners = new Set<Listener>();
  let client: StompClientLike | null = null;
  let status: RealtimeStatus = "idle";
  let failures = 0;
  let hasConnectedBefore = false;

  function setStatus(next: RealtimeStatus) {
    if (next === status) return;
    status = next;
    for (const listener of [...statusListeners]) listener();
  }

  function attach(entry: Entry) {
    if (client?.connected) {
      entry.stomp = client.subscribe(entry.destination, (message) => entry.handler(message.body));
    }
  }

  function ensureClient() {
    if (client || !url) return;
    const created = factory(url);
    created.onConnect = () => {
      failures = 0;
      created.reconnectDelay = reconnectDelay(1);
      for (const entry of entries) attach(entry);
      setStatus("connected");
      if (hasConnectedBefore) {
        for (const listener of [...reconnectListeners]) listener();
      }
      hasConnectedBefore = true;
    };
    created.onWebSocketClose = () => {
      if (client !== created) return;
      failures += 1;
      created.reconnectDelay = reconnectDelay(failures);
      for (const entry of entries) entry.stomp = null;
      setStatus(
        failures >= OFFLINE_AFTER_FAILURES
          ? "offline"
          : hasConnectedBefore
            ? "reconnecting"
            : "connecting",
      );
    };
    created.onStompError = () => {
      // The server closes the socket after an ERROR frame; onWebSocketClose handles the retry.
    };
    client = created;
    setStatus("connecting");
    created.activate();
  }

  function releaseClientIfUnused() {
    if (entries.size > 0 || !client) return;
    const closing = client;
    client = null;
    failures = 0;
    hasConnectedBefore = false;
    setStatus("idle");
    void closing.deactivate();
  }

  return {
    subscribe(destination, handler) {
      const entry: Entry = { destination, handler, stomp: null };
      entries.add(entry);
      ensureClient();
      attach(entry);
      return () => {
        entries.delete(entry);
        try {
          entry.stomp?.unsubscribe();
        } catch {
          // Already gone with a closed socket; nothing to undo.
        }
        releaseClientIfUnused();
      };
    },
    getStatus: () => status,
    onStatusChange(listener) {
      statusListeners.add(listener);
      return () => statusListeners.delete(listener);
    },
    onReconnect(listener) {
      reconnectListeners.add(listener);
      return () => reconnectListeners.delete(listener);
    },
  };
}

let shared: RealtimeConnection | null = null;

/** The app-wide connection to `NEXT_PUBLIC_WS_URL` (API.md §12.1). */
export function realtime(): RealtimeConnection {
  shared ??= createRealtimeConnection(process.env.NEXT_PUBLIC_WS_URL);
  return shared;
}
