import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MapPin } from "lucide-react";
import { vi } from "vitest";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { OfflineBanner } from "@/components/feedback/OfflineBanner";
import { PageErrorState } from "@/components/feedback/PageErrorState";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { StatusChip } from "@/components/feedback/StatusChip";
import { ToastProvider, useToast, type ToastOptions } from "@/components/feedback/Toast";
import { reportServerReachable, reportServerUnreachable } from "@/lib/api/reachability";
import { act } from "react";

describe("Banner", () => {
  it("renders message, title and action; alerts when asked", () => {
    render(
      <Banner tone="danger" title="No route" live="alert" action={<button>Retry</button>}>
        No route is available to this destination right now.
      </Banner>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("No route");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("shows title, description and one action", () => {
    render(
      <EmptyState
        icon={MapPin}
        title="No places on this floor yet."
        description="Admins can add places."
        action={<button>Clear filter</button>}
      />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "No places on this floor yet.",
    );
    expect(screen.getByRole("button", { name: "Clear filter" })).toBeInTheDocument();
  });
});

describe("PageErrorState", () => {
  it("shows the generic message, a reference code and Retry", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(<PageErrorState onRetry={onRetry} referenceCode="req-42" />);
    expect(screen.getByRole("heading", { name: "Something went wrong." })).toBeInTheDocument();
    expect(screen.getByText("req-42")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe("StatusChip", () => {
  it.each([
    ["open", "Open"],
    ["blocked", "Blocked"],
    ["unavailable", "Unavailable"],
    ["reconnecting", "Reconnecting…"],
    ["offline", "Offline"],
  ] as const)("%s shows the label %s", (status, label) => {
    render(<StatusChip status={status} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});

describe("SkeletonList", () => {
  it("announces loading and renders the requested rows", () => {
    const { container } = render(<SkeletonList label="Loading floors" rows={3} />);
    expect(screen.getByRole("status", { name: "Loading floors" })).toBeInTheDocument();
    expect(container.querySelectorAll(".animate-shimmer")).toHaveLength(3);
  });
});

describe("OfflineBanner", () => {
  it("appears when the server is unreachable and hides when it recovers", () => {
    render(<OfflineBanner />);
    expect(screen.queryByRole("alert")).toBeNull();
    act(() => reportServerUnreachable());
    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach NEXUS servers");
    act(() => reportServerReachable());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Toast", () => {
  function Trigger({ options }: { readonly options: readonly ToastOptions[] }) {
    const { showToast } = useToast();
    return <button onClick={() => options.forEach((option) => showToast(option))}>Show</button>;
  }

  it("shows at most two toasts, newest first, with an optional action", async () => {
    const onUndo = vi.fn();
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger
          options={[
            { tone: "info", message: "First" },
            { tone: "success", message: "Second" },
            { tone: "warning", message: "Third", action: { label: "Undo", onSelect: onUndo } },
          ]}
        />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.queryByText("First")).toBeNull();
    const messages = screen.getAllByText(/Second|Third/).map((node) => node.textContent);
    expect(messages).toEqual(["Third", "Second"]);
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalled();
  });

  it("can be dismissed", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger options={[{ tone: "danger", message: "Couldn't save." }]} />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByText("Couldn't save.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByText("Couldn't save.")).toBeNull();
  });
});
