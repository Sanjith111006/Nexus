import {
  boundsForPoints,
  ensureMinimumSpan,
  expandBounds,
  fitBounds,
  fitBoundsPadded,
  MAX_PIXELS_PER_METER,
  MIN_ZOOM,
  pan,
  project,
  toSvgTransform,
  unproject,
  zoomAt,
  zoomBy,
} from "@/lib/map/viewTransform";

describe("map view transforms", () => {
  it("finds and expands point bounds", () => {
    expect(boundsForPoints([])).toBeNull();
    expect(
      boundsForPoints([
        { x: 4, y: 8 },
        { x: -2, y: 3 },
      ]),
    ).toEqual({
      minX: -2,
      minY: 3,
      maxX: 4,
      maxY: 8,
    });
    expect(expandBounds({ minX: 1, minY: 2, maxX: 3, maxY: 4 }, 2)).toEqual({
      minX: -1,
      minY: 0,
      maxX: 5,
      maxY: 6,
    });
  });

  it("fits bounds and keeps pointer position stable while zooming", () => {
    const transform = fitBounds(
      { minX: 0, minY: 0, maxX: 20, maxY: 10 },
      { width: 200, height: 200 },
    );
    expect(transform).toEqual({ scale: 10, translateX: 0, translateY: 50 });

    expect(zoomAt(transform, { x: 50, y: 75 }, 20, 10)).toEqual({
      scale: 20,
      translateX: -50,
      translateY: 25,
    });
  });

  it("pans and creates SVG transforms", () => {
    const moved = pan({ scale: 2, translateX: 3, translateY: 4 }, { x: -1, y: 5 });
    expect(moved).toEqual({ scale: 2, translateX: 2, translateY: 9 });
    expect(toSvgTransform(moved)).toBe("translate(2 9) scale(2)");
  });
});

describe("padded fitting and projection", () => {
  it("fits inside a padded viewport and caps the zoom-in limit", () => {
    expect(
      fitBoundsPadded({ minX: 0, minY: 0, maxX: 10, maxY: 10 }, { width: 120, height: 120 }, 10),
    ).toEqual({ scale: 10, translateX: 10, translateY: 10 });
    expect(
      fitBoundsPadded({ minX: 5, minY: 5, maxX: 5, maxY: 5 }, { width: 200, height: 200 }, 0).scale,
    ).toBe(MAX_PIXELS_PER_METER);
  });

  it("projects and unprojects symmetrically", () => {
    const t = { scale: 4, translateX: 10, translateY: -2 };
    const screen = project(t, { x: 3, y: 5 });
    expect(screen).toEqual({ x: 22, y: 18 });
    expect(unproject(t, screen)).toEqual({ x: 3, y: 5 });
  });

  it("zooms by a factor and clamps to the zoom-out limit", () => {
    const t = { scale: 10, translateX: 0, translateY: 0 };
    expect(zoomBy(t, { x: 0, y: 0 }, 2, 10).scale).toBe(20);
    expect(zoomBy(t, { x: 0, y: 0 }, 0.1, 10).scale).toBeCloseTo(10 * MIN_ZOOM);
  });
});

describe("insets and minimum span", () => {
  it("centres the fit in the area left uncovered by insets", () => {
    const t = fitBoundsPadded(
      { minX: 0, minY: 0, maxX: 10, maxY: 10 },
      { width: 400, height: 100 },
      0,
      { right: 200 },
    );
    expect(t.scale).toBe(10);
    // Content centre (5 m) lands at the centre of the left 200 px.
    expect(5 * t.scale + t.translateX).toBe(100);
  });

  it("never lets insets cover more than two thirds of the viewport", () => {
    const t = fitBoundsPadded(
      { minX: 0, minY: 0, maxX: 10, maxY: 10 },
      { width: 300, height: 300 },
      0,
      { right: 10_000 },
    );
    expect(t.scale).toBe(10);
  });

  it("grows short bounds to a minimum span around their centre", () => {
    expect(ensureMinimumSpan({ minX: 4, minY: 10, maxX: 6, maxY: 10 }, 16)).toEqual({
      minX: -3,
      minY: 2,
      maxX: 13,
      maxY: 18,
    });
    const wide = { minX: 0, minY: 0, maxX: 40, maxY: 30 };
    expect(ensureMinimumSpan(wide, 16)).toEqual(wide);
  });
});
