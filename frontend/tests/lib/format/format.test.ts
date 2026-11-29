import {
  THIN_SPACE as S,
  floorBadgeText,
  floorFullLabel,
  formatDistance,
  formatDistanceParts,
  formatDistanceSpoken,
  formatDuration,
  formatDurationApprox,
  formatDurationSpoken,
  formatExecutionTime,
  formatFloorChanges,
  formatRouteAnnouncement,
} from "@/lib/format";

describe("formatDistance", () => {
  it("shows whole metres with a thin space", () => {
    expect(formatDistance(42.5)).toBe(`43${S}m`);
    expect(formatDistance(42.4)).toBe(`42${S}m`);
    expect(formatDistance(1234)).toBe(`1,234${S}m`);
  });

  it("treats invalid and negative values as zero", () => {
    expect(formatDistance(Number.NaN)).toBe(`0${S}m`);
    expect(formatDistance(-3)).toBe(`0${S}m`);
  });

  it("splits value and unit for separate styling", () => {
    expect(formatDistanceParts(18.5)).toEqual({ value: "19", unit: "m" });
  });

  it("has a spoken form", () => {
    expect(formatDistanceSpoken(1)).toBe("1 metre");
    expect(formatDistanceSpoken(42)).toBe("42 metres");
  });
});

describe("formatDuration", () => {
  it("formats seconds, minutes and hours with padded parts", () => {
    expect(formatDuration(45)).toBe(`45${S}s`);
    expect(formatDuration(65)).toBe(`1${S}min 05${S}s`);
    expect(formatDuration(120)).toBe(`2${S}min 00${S}s`);
    expect(formatDuration(3725)).toBe(`1${S}h 02${S}min`);
    expect(formatDuration(0)).toBe(`0${S}s`);
  });

  it("has an approximate form for summaries", () => {
    expect(formatDurationApprox(56)).toBe(`56${S}s`);
    expect(formatDurationApprox(65)).toBe(`about 1${S}min`);
  });

  it("has a spoken form", () => {
    expect(formatDurationSpoken(1)).toBe("1 second");
    expect(formatDurationSpoken(30)).toBe("30 seconds");
    expect(formatDurationSpoken(65)).toBe("about 1 minute");
    expect(formatDurationSpoken(150)).toBe("about 3 minutes");
  });
});

describe("formatExecutionTime", () => {
  it("converts microseconds to milliseconds", () => {
    expect(formatExecutionTime(800)).toBe(`0.8${S}ms`);
    expect(formatExecutionTime(12_400)).toBe(`12.4${S}ms`);
    expect(formatExecutionTime(40)).toBe(`0.04${S}ms`);
    expect(formatExecutionTime(-1)).toBe(`0.0${S}ms`);
  });
});

describe("floor labels", () => {
  const floor = { shortLabel: "1", name: "Labs" };

  it("uses data labels", () => {
    expect(floorBadgeText(floor)).toBe("1");
    expect(floorFullLabel(floor)).toBe("1 — Labs");
    expect(floorFullLabel({ shortLabel: "G", name: "G" })).toBe("G");
  });

  it("pluralises floor changes", () => {
    expect(formatFloorChanges(0)).toBe("No floor changes");
    expect(formatFloorChanges(1)).toBe("1 floor change");
    expect(formatFloorChanges(2)).toBe("2 floor changes");
  });
});

describe("formatRouteAnnouncement", () => {
  it("matches the DESIGN.md §11.4 example", () => {
    expect(
      formatRouteAnnouncement({ distanceMeters: 42, estimatedTimeSeconds: 56, floorChanges: 1 }),
    ).toBe("Route found: 42 metres, 56 seconds, 1 floor change");
    expect(
      formatRouteAnnouncement({ distanceMeters: 42, estimatedTimeSeconds: 65, floorChanges: 1 }),
    ).toBe("Route found: 42 metres, about 1 minute, 1 floor change");
  });
});
