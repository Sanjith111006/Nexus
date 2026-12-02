import { vi } from "vitest";
import {
  OFFLINE_AFTER_FAILURES,
  createRealtimeConnection,
  reconnectDelay,
  type StompClientLike,
} from "@/lib/realtime/connection";

/** A fake STOMP client the test drives by hand. */
function fakeFactory() {
  const clients: FakeClient[] = [];
  class FakeClient implements StompClientLike {
    reconnectDelay = 0;
    connected = false;
    onConnect: StompClientLike["onConnect"] = () => undefined;
    onWebSocketClose: StompClientLike["onWebSocketClose"] = () => undefined;
    onStompError: StompClientLike["onStompError"] = () => undefined;
    readonly subscriptions = new Map<string, (message: { body: string }) => void>();
    readonly activate = vi.fn();
    readonly deactivate = vi.fn(async () => undefined);
    subscribe(destination: string, callback: (message: { body: string }) => void) {
      this.subscriptions.set(destination, callback);
      return { id: destination, unsubscribe: () => this.subscriptions.delete(destination) };
    }
    open() {
      this.connected = true;
      this.onConnect({} as never);
    }
    drop() {
      this.connected = false;
      this.subscriptions.clear();
      this.onWebSocketClose({} as CloseEvent);
    }
  }
  return {
    clients,
    factory: () => {
      const client = new FakeClient();
      clients.push(client);
      return client;
    },
  };
}

describe("realtime connection (T17.1)", () => {
  it("backs off 1 s, 2 s, 5 s, then every 10 s (API.md §7.1)", () => {
    expect([1, 2, 3, 4, 9].map(reconnectDelay)).toEqual([1_000, 2_000, 5_000, 10_000, 10_000]);
  });

  it("stays idle without a URL", () => {
    const { clients, factory } = fakeFactory();
    const connection = createRealtimeConnection(undefined, factory);
    connection.subscribe("/topic/routes/x", vi.fn());
    expect(clients).toHaveLength(0);
    expect(connection.getStatus()).toBe("idle");
  });

  it("connects lazily, subscribes, and delivers messages", () => {
    const { clients, factory } = fakeFactory();
    const connection = createRealtimeConnection("ws://test/ws", factory);
    expect(clients).toHaveLength(0);
    const handler = vi.fn();
    connection.subscribe("/topic/buildings/1/status", handler);
    const client = clients[0];
    expect(client?.activate).toHaveBeenCalled();
    expect(connection.getStatus()).toBe("connecting");
    client?.open();
    expect(connection.getStatus()).toBe("connected");
    client?.subscriptions.get("/topic/buildings/1/status")?.({ body: "hello" });
    expect(handler).toHaveBeenCalledWith("hello");
  });

  it("re-subscribes and notifies after a reconnect; reports offline after repeated failures", () => {
    const { clients, factory } = fakeFactory();
    const connection = createRealtimeConnection("ws://test/ws", factory);
    const onReconnect = vi.fn();
    connection.onReconnect(onReconnect);
    connection.subscribe("/topic/routes/abc", vi.fn());
    const client = clients[0];
    client?.open();
    expect(onReconnect).not.toHaveBeenCalled();

    client?.drop();
    expect(connection.getStatus()).toBe("reconnecting");
    expect(client?.reconnectDelay).toBe(1_000);
    for (let failure = 2; failure <= OFFLINE_AFTER_FAILURES; failure += 1) client?.drop();
    expect(connection.getStatus()).toBe("offline");
    expect(client?.reconnectDelay).toBe(5_000);

    client?.open();
    expect(connection.getStatus()).toBe("connected");
    expect(client?.subscriptions.has("/topic/routes/abc")).toBe(true);
    expect(onReconnect).toHaveBeenCalledTimes(1);
  });

  it("closes the socket when the last subscriber leaves", () => {
    const { clients, factory } = fakeFactory();
    const connection = createRealtimeConnection("ws://test/ws", factory);
    const first = connection.subscribe("/topic/a", vi.fn());
    const second = connection.subscribe("/topic/b", vi.fn());
    clients[0]?.open();
    first();
    expect(clients[0]?.deactivate).not.toHaveBeenCalled();
    second();
    expect(clients[0]?.deactivate).toHaveBeenCalled();
    expect(connection.getStatus()).toBe("idle");
  });
});
