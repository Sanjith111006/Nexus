import { loginHref, safeNextPath } from "@/lib/auth/nextPath";
import { validateAuthField, validateAuthForm, type AuthFormValues } from "@/lib/auth/validation";

describe("safeNextPath", () => {
  it.each([
    ["/admin", "/admin"],
    ["/navigate?building=1&to=5", "/navigate?building=1&to=5"],
    [null, "/"],
    ["", "/"],
    ["https://evil.example", "/"],
    ["//evil.example", "/"],
    ["/\\evil.example", "/"],
    ["/login", "/"],
    ["/login?next=/admin", "/"],
    ["admin", "/"],
  ])("%s → %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it("builds login links with an optional reason", () => {
    expect(loginHref("/admin")).toBe("/login?next=%2Fadmin");
    expect(loginHref("/admin", "expired")).toBe("/login?next=%2Fadmin&reason=expired");
  });
});

describe("auth validation", () => {
  const valid: AuthFormValues = {
    name: "Sam",
    email: "sam@example.test",
    password: "test-password-123",
    confirmPassword: "test-password-123",
  };

  it("accepts valid register input", () => {
    expect(validateAuthForm(valid, "register")).toEqual({});
  });

  it("only checks email and presence of password when logging in", () => {
    expect(validateAuthForm({ ...valid, name: "", password: "short" }, "login")).toEqual({});
    expect(validateAuthForm({ ...valid, password: "" }, "login")).toEqual({
      password: "Enter your password.",
    });
  });

  it("enforces the API.md §4.4 rules when registering", () => {
    expect(validateAuthField("password", { ...valid, password: "short" }, "register")).toBe(
      "Use at least 8 characters.",
    );
    expect(validateAuthField("name", { ...valid, name: "   " }, "register")).toBe(
      "Enter your name.",
    );
    expect(validateAuthField("email", { ...valid, email: "nope" }, "register")).toMatch(
      /email address like/,
    );
    expect(
      validateAuthField("confirmPassword", { ...valid, confirmPassword: "different" }, "register"),
    ).toBe("The passwords don't match.");
  });
});
