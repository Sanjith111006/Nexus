import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { LOGIN_MESSAGES, LoginForm } from "@/app/login/LoginForm";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";
import { TEST_USER, guest, renderWithProviders, signedIn } from "../../support/render";
import { resetNavigation, router, setLocation } from "../../support/navigation";

vi.mock("next/navigation", () =>
  import("../../support/navigation").then((m) => m.navigationModule),
);

async function fillLogin(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
  return user;
}

describe("LoginForm", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    resetNavigation();
    setLocation("/login", "next=/admin");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("logs in and returns to the next page", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ body: TEST_USER }));
    renderWithProviders(<LoginForm />, { user: guest });
    await fillLogin("user@example.test", "test-password-123");
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/admin"));
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/login");
    expect(JSON.parse(String(init?.body))).toEqual({
      email: "user@example.test",
      password: "test-password-123",
    });
  });

  it("validates before calling the API and keeps input", async () => {
    renderWithProviders(<LoginForm />, { user: guest });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(LOGIN_MESSAGES.fixFields);
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveValue("not-an-email");
  });

  it("shows the same message for unknown email and wrong password", async () => {
    fetchMock.mockResolvedValueOnce(problem(401, "INVALID_CREDENTIALS", "Bad credentials."));
    renderWithProviders(<LoginForm />, { user: guest });
    await fillLogin("user@example.test", "wrong-password");
    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_MESSAGES.invalidCredentials);
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Password")).toHaveValue("wrong-password");
  });

  it("explains rate limiting", async () => {
    fetchMock.mockResolvedValueOnce(problem(429, "RATE_LIMITED", "Slow down."));
    renderWithProviders(<LoginForm />, { user: guest });
    await fillLogin("user@example.test", "test-password-123");
    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_MESSAGES.rateLimited);
  });

  it("shows the session-expired notice", () => {
    setLocation("/login", "next=/admin&reason=expired");
    renderWithProviders(<LoginForm />, { user: guest });
    expect(screen.getByText(LOGIN_MESSAGES.sessionExpired)).toBeInTheDocument();
  });

  it("registers, mapping EMAIL_TAKEN onto the email field", async () => {
    setLocation("/login", "mode=register");
    fetchMock.mockResolvedValueOnce(problem(409, "EMAIL_TAKEN", "Email already registered."));
    renderWithProviders(<LoginForm />, { user: guest });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Name"), "Sam");
    await user.type(screen.getByLabelText("Email"), "sam@example.test");
    await user.type(screen.getByLabelText("Password"), "test-password-123");
    await user.type(screen.getByLabelText("Confirm password"), "test-password-123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(LOGIN_MESSAGES.emailTaken);
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(LOGIN_MESSAGES.emailTaken);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/auth/register");
    expect(JSON.parse(String(init?.body))).toEqual({
      name: "Sam",
      email: "sam@example.test",
      password: "test-password-123",
    });
  });

  it("maps server field errors to fields", async () => {
    setLocation("/login", "mode=register");
    fetchMock.mockResolvedValueOnce(
      problem(422, "VALIDATION_FAILED", "Invalid.", {
        errors: [{ field: "name", message: "Name is too long." }],
      }),
    );
    renderWithProviders(<LoginForm />, { user: guest });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Name"), "Sam");
    await user.type(screen.getByLabelText("Email"), "sam@example.test");
    await user.type(screen.getByLabelText("Password"), "test-password-123");
    await user.type(screen.getByLabelText("Confirm password"), "test-password-123");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Name is too long."),
    );
  });

  it("switches mode through the URL", async () => {
    renderWithProviders(<LoginForm />, { user: guest });
    const user = userEvent.setup();
    await user.click(screen.getByRole("radio", { name: "Register" }));
    expect(router.replace).toHaveBeenCalledWith("/login?next=%2Fadmin&mode=register");
  });

  it("offers to continue when already logged in", () => {
    renderWithProviders(<LoginForm />, { user: signedIn(TEST_USER) });
    expect(screen.getByText(/logged in as Test User/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/admin");
  });
});
