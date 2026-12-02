import { FloorPlanMap } from "@/components/map2d/FloorPlanMap";
import {
  PREVIEW_BUILDING,
  PREVIEW_EDGES,
  PREVIEW_FLOORS,
  PREVIEW_LOCATIONS,
  PREVIEW_NODES,
  PREVIEW_ROUTE,
} from "@/lib/map/previewPlan";

/**
 * Landing hero visual: the seed building's ground floor with a sample route, drawn by the real
 * map component (DESIGN.md §12.1, IMPLEMENTATION_PLAN T11.2). Purely decorative — the page
 * text carries all the information — so it is hidden from assistive technology.
 */
export function PlanPreview() {
  return (
    <div className="aspect-[2/1] w-full">
      <FloorPlanMap
        decorative
        building={PREVIEW_BUILDING}
        floors={PREVIEW_FLOORS}
        nodes={PREVIEW_NODES}
        edges={PREVIEW_EDGES}
        locations={PREVIEW_LOCATIONS}
        selectedFloorId={1}
        route={PREVIEW_ROUTE}
      />
    </div>
  );
}
