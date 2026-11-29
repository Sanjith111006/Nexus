import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Button } from "@/components/ui/Button";
import { FormField, TextInput } from "@/components/ui/FormField";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Switch } from "@/components/ui/Switch";

describe("Button", () => {
  it("is a non-submitting button by default", () => {
    render(<Button>Get route</Button>);
    expect(screen.getByRole("button", { name: "Get route" })).toHaveAttribute("type", "button");
  });

  it("keeps its label, disables itself and reports busy while loading", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button variant="primary" loading onClick={onClick}>
        Save floor
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save floor" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders a link when asChild", () => {
    render(
      <Button asChild variant="primary">
        <a href="/navigate">Start navigating</a>
      </Button>,
    );
    expect(screen.getByRole("link", { name: "Start navigating" })).toHaveAttribute(
      "href",
      "/navigate",
    );
  });
});

describe("SegmentedControl", () => {
  function Harness() {
    const [value, setValue] = useState<"ASTAR" | "DIJKSTRA">("ASTAR");
    return (
      <SegmentedControl
        label="Algorithm"
        value={value}
        onValueChange={setValue}
        options={[
          { value: "ASTAR", label: "A*" },
          { value: "DIJKSTRA", label: "Dijkstra" },
        ]}
      />
    );
  }

  it("behaves as a radio group", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("radiogroup", { name: "Algorithm" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "A*" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "A*" }));
    // Held key: Radix selects on the roving-focus move only while the arrow is down.
    await user.keyboard("{ArrowRight>}");
    await waitFor(() => expect(screen.getByRole("radio", { name: "Dijkstra" })).toBeChecked());
    await user.keyboard("{/ArrowRight}");
  });
});

describe("Switch", () => {
  it("toggles via its label and shows helper text when locked", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <Switch label="Avoid stairs" checked={false} onCheckedChange={onChange} />,
    );
    await user.click(screen.getByText("Avoid stairs"));
    expect(onChange).toHaveBeenCalledWith(true);

    rerender(
      <Switch
        label="Avoid stairs"
        checked
        disabled
        helperText="Included in wheelchair accessible"
        onCheckedChange={onChange}
      />,
    );
    const control = screen.getByRole("switch", { name: "Avoid stairs" });
    expect(control).toBeDisabled();
    expect(control).toHaveAccessibleDescription("Included in wheelchair accessible");
  });
});

describe("FormField", () => {
  it("links label, hint and error to the input", () => {
    render(
      <FormField label="Distance" hint="Minimum 12.4 m" error="Too short.">
        {(control) => <TextInput {...control} suffix="m" />}
      </FormField>,
    );
    const input = screen.getByLabelText("Distance");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Minimum 12.4 m Too short.");
  });

  it("marks optional fields", () => {
    render(
      <FormField label="Description" optional>
        {(control) => <TextInput {...control} />}
      </FormField>,
    );
    expect(screen.getByLabelText("Description (optional)")).not.toHaveAttribute("aria-invalid");
  });
});
