import {
  DETAIL_DRAWER_PIXELS,
  mapInsetsForLayout,
  SHEET_PEEK_PIXELS,
} from "@/lib/map/layoutInsets";

describe("mapInsetsForLayout", () => {
  it("reserves the sheet peek on phones", () => {
    expect(mapInsetsForLayout({ isDesktop: false, isWide: false, detailOpen: true })).toEqual({
      bottom: SHEET_PEEK_PIXELS,
    });
  });

  it("reserves the drawer only while it is open over the map", () => {
    expect(mapInsetsForLayout({ isDesktop: true, isWide: false, detailOpen: true })).toEqual({
      right: DETAIL_DRAWER_PIXELS,
    });
    expect(mapInsetsForLayout({ isDesktop: true, isWide: false, detailOpen: false })).toBeNull();
    expect(mapInsetsForLayout({ isDesktop: true, isWide: true, detailOpen: true })).toBeNull();
  });
});
