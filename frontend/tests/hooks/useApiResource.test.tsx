import { act, renderHook, waitFor } from "@testing-library/react";
import { vi } from "vitest";
import { useApiResource } from "@/hooks/useApiResource";
import { ApiError } from "@/lib/api/errors";
import { requestRetryAll } from "@/lib/api/reachability";

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("useApiResource", () => {
  it("is idle without a key", () => {
    const fetcher = vi.fn();
    const { result } = renderHook(() => useApiResource(null, fetcher));
    expect(result.current.status).toBe("idle");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("goes loading → success", async () => {
    const { result } = renderHook(() => useApiResource("k", async () => "value"));
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("value");
    expect(result.current.error).toBeNull();
  });

  it("exposes a typed error and retries, keeping old data visible", async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const third = deferred<string>();
    const fetcher = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
      .mockReturnValueOnce(third.promise);
    const { result } = renderHook(() => useApiResource("k", fetcher));

    await act(async () => first.resolve("one"));
    expect(result.current.data).toBe("one");

    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBe("one");

    await act(async () =>
      second.reject(new ApiError({ status: 503, code: "SERVICE_UNAVAILABLE", message: "x" })),
    );
    expect(result.current.status).toBe("error");
    expect(result.current.error?.code).toBe("SERVICE_UNAVAILABLE");
    expect(result.current.data).toBe("one");

    // The global offline banner's Retry re-runs failed resources.
    act(() => requestRetryAll());
    expect(fetcher).toHaveBeenCalledTimes(3);
    await act(async () => third.resolve("three"));
    expect(result.current.status).toBe("success");
    expect(result.current.data).toBe("three");
  });

  it("wraps unknown errors", async () => {
    const { result } = renderHook(() =>
      useApiResource("k", async () => {
        throw new Error("boom");
      }),
    );
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(result.current.error?.message).toBe("Something went wrong.");
  });

  it("does not leak data from a previous key", async () => {
    const { result, rerender } = renderHook(({ id }) => useApiResource(id, async () => id), {
      initialProps: { id: "a" },
    });
    await waitFor(() => expect(result.current.data).toBe("a"));
    rerender({ id: "b" });
    expect(result.current.status).toBe("loading");
    expect(result.current.data).toBeNull();
    await waitFor(() => expect(result.current.data).toBe("b"));
  });

  it("aborts the request on unmount", async () => {
    let captured: AbortSignal | null = null;
    const { unmount } = renderHook(() =>
      useApiResource("k", (signal) => {
        captured = signal;
        return new Promise<string>(() => undefined);
      }),
    );
    unmount();
    expect(captured).not.toBeNull();
    expect((captured as unknown as AbortSignal).aborted).toBe(true);
  });
});
