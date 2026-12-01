import { render, screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { BuildingScene3D } from "@/components/map3d/BuildingScene3D";
import { BUILDING, EDGES, FLOORS, LOCATIONS, NODES, ROUTE } from "../../support/mapFixture";

const sceneMock = vi.hoisted(() => ({ throwOnRender: false }));

vi.mock("@/components/map3d/BuildingScene", () => ({
  BuildingScene: () => {
    if (sceneMock.throwOnRender) {
      throw new Error("WebGL context lost");
    }
    return <p>3D scene</p>;
  },
}));

const props = {
  building: BUILDING,
  floors: FLOORS,
  nodes: NODES,
  edges: EDGES,
  locations: LOCATIONS,
  selectedFloorId: 1,
  route: ROUTE,
  fallback: <p>2D map</p>,
};

function stubWebGL(available: boolean) {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    available ? ({} as RenderingContext) : null,
  );
}

describe("BuildingScene3D", () => {
  afterEach(() => {
    sceneMock.throwOnRender = false;
    vi.restoreAllMocks();
  });

  it("falls back to 2D without WebGL and reports why", () => {
    stubWebGL(false);
    const onFallback = vi.fn();
    render(<BuildingScene3D {...props} onFallback={onFallback} />);
    expect(screen.getByText("2D map")).toBeInTheDocument();
    expect(onFallback).toHaveBeenCalledWith("webgl-unavailable");
  });

  it("lazy-loads the scene when WebGL is available", async () => {
    stubWebGL(true);
    render(<BuildingScene3D {...props} />);
    expect(await screen.findByText("3D scene")).toBeInTheDocument();
  });

  it("falls back to 2D when the scene throws", async () => {
    stubWebGL(true);
    sceneMock.throwOnRender = true;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const onFallback = vi.fn();
    render(<BuildingScene3D {...props} onFallback={onFallback} />);
    expect(await screen.findByText("2D map")).toBeInTheDocument();
    expect(onFallback).toHaveBeenCalledWith("render-failed");
  });
});
