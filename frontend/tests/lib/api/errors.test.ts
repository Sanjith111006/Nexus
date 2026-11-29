import {
  ApiError,
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  apiErrorFromResponse,
} from "@/lib/api/errors";

const noHeaders = new Headers();

describe("apiErrorFromResponse", () => {
  it("parses a validation problem with field errors", () => {
    const error = apiErrorFromResponse(
      422,
      {
        type: "https://nexus.app/problems/validation-failed",
        title: "Validation failed",
        status: 422,
        detail: "Some fields are invalid.",
        code: "VALIDATION_FAILED",
        requestId: "abc",
        errors: [
          { field: "email", message: "Must be a valid email." },
          { field: 3, message: "ignored" },
        ],
      },
      noHeaders,
    );
    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.message).toBe("Some fields are invalid.");
    expect(error.requestId).toBe("abc");
    expect(error.fieldErrors).toEqual([{ field: "email", message: "Must be a valid email." }]);
  });

  it("keeps details for HAS_DEPENDENTS", () => {
    const error = apiErrorFromResponse(
      409,
      { code: "HAS_DEPENDENTS", detail: "Floor has nodes.", details: { nodes: 4, locations: 2 } },
      noHeaders,
    );
    expect(error.details).toEqual({ nodes: 4, locations: 2 });
  });

  it("never shows 500 details", () => {
    const error = apiErrorFromResponse(
      500,
      { code: "INTERNAL_ERROR", detail: "NullPointerException at …" },
      noHeaders,
    );
    expect(error.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(error.code).toBe("INTERNAL_ERROR");
  });

  it("reads Retry-After for rate limits", () => {
    const error = apiErrorFromResponse(
      429,
      { code: "RATE_LIMITED", detail: "Too many requests." },
      new Headers({ "Retry-After": "30" }),
    );
    expect(error.retryAfterSeconds).toBe(30);
  });

  it("handles a proxy 502 without a problem body", () => {
    const error = apiErrorFromResponse(502, undefined, new Headers({ "X-Request-Id": "r-1" }));
    expect(error.code).toBeNull();
    expect(error.message).toBe(NETWORK_ERROR_MESSAGE);
    expect(error.requestId).toBe("r-1");
    expect(error.isServerUnreachable).toBe(true);
  });

  it("ignores unknown codes", () => {
    const error = apiErrorFromResponse(400, { code: "SOMETHING_NEW", detail: "x" }, noHeaders);
    expect(error.code).toBeNull();
  });
});

describe("ApiError", () => {
  it("flags network failures as unreachable", () => {
    const error = new ApiError({ status: 0, code: null, message: "x", isNetworkError: true });
    expect(error.isServerUnreachable).toBe(true);
    expect(error).toBeInstanceOf(Error);
  });
});
