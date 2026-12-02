import { useState } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { LocationSearch } from "@/components/navigation/LocationSearch";
import { BUILDING_MAP } from "../../support/buildingMap";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";

const LAB_RESULT = {
  id: 31,
  name: "Networks Lab",
  roomCode: "201",
  type: "LAB",
  nodeId: 203,
  floorId: 2,
  floorShortLabel: "1",
  floorName: "Floor 1",
};

function Harness({ onSelect = vi.fn() }: { readonly onSelect?: (id: number) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <LocationSearch
      label="To"
      buildingId={1}
      selectedLabel={selected}
      onSelect={(id) => {
        onSelect(id);
        setSelected(`Location ${id}`);
      }}
      onClear={() => setSelected(null)}
      locations={[
        ...BUILDING_MAP.locations,
        {
          id: 50,
          floorId: 1,
          nodeId: 101,
          name: "Main Entrance",
          roomCode: null,
          type: "ENTRANCE",
          description: null,
          rect: { x: 0, y: 10, width: 2, depth: 4 },
        },
      ]}
      floors={BUILDING_MAP.floors}
    />
  );
}

describe("LocationSearch", () => {
  let fetchMock: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetchMock = mockFetch();
    window.sessionStorage.clear();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is an accessible combobox that suggests entrances when empty", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox", { name: "To" });
    await user.click(input);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Entrances" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Main Entrance/ })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("searches after the debounce and selects with the keyboard", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ body: { items: [LAB_RESULT] } }));
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<Harness onSelect={onSelect} />);
    await user.type(screen.getByRole("combobox", { name: "To" }), "lab");
    await screen.findByRole("option", { name: /Networks Lab/ });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      "/api/locations/search?buildingId=1&q=lab&limit=10",
    );
    await user.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(31);
    expect(screen.getByRole("combobox", { name: "To" })).toHaveValue("Location 31");
  });

  it("explains when nothing matches", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ body: { items: [] } }));
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByRole("combobox", { name: "To" }), "zzz");
    expect(await screen.findByText(/No places match/)).toHaveTextContent(
      "No places match ‘zzz’. Try a room number or a different name.",
    );
  });

  it("shows a search error with Retry", async () => {
    fetchMock
      .mockResolvedValueOnce(problem(500, "INTERNAL_ERROR"))
      .mockResolvedValueOnce(jsonResponse({ body: { items: [LAB_RESULT] } }));
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByRole("combobox", { name: "To" }), "lab");
    expect(await screen.findByText("Search isn't working right now.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("option", { name: /Networks Lab/ });
  });

  it("closes on Escape and remembers chosen places as Recent", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ body: { items: [LAB_RESULT] } }));
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox", { name: "To" });
    await user.type(input, "lab");
    await user.click(await screen.findByRole("option", { name: /Networks Lab/ }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 150));
    });
    await user.click(input);
    await waitFor(() => expect(screen.getByRole("group", { name: "Recent" })).toBeInTheDocument());
    await user.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });
});
