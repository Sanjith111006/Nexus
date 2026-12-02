import { labelFits } from "@/components/map2d/layers/RoomsLayer";

describe("room label fitting", () => {
  it("fits a label only when it is narrower than the room minus padding", () => {
    expect(labelFits("G01", true, 40)).toBe(true);
    expect(labelFits("Main Entrance", false, 54)).toBe(false);
    expect(labelFits("Main Entrance", false, 200)).toBe(true);
  });
});
