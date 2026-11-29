import { boundsForPoints, expandBounds, fitBounds, pan, toSvgTransform, zoomAt } from "@/lib/map/viewTransform";

describe("map view transforms", () => {
  it("finds and expands point bounds", () => {
    expect(boundsForPoints([])).toBeNull();
    expect(boundsForPoints([{ x: 4, y: 8 }, { x: -2, y: 3 }])).toEqual({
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
    const transform = fitBounds({ minX: 0, minY: 0, maxX: 20, maxY: 10 }, { width: 200, height: 200 });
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
