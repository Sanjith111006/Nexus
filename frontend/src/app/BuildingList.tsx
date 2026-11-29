"use client";

import Link from "next/link";
import { ArrowRight, Building2, RotateCw } from "lucide-react";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Skeleton } from "@/components/feedback/Skeleton";
import { Button } from "@/components/ui/Button";
import { Card, CardLink } from "@/components/ui/Card";
import { useApiResource } from "@/hooks/useApiResource";
import { useDeferredLoading } from "@/hooks/useDeferredLoading";
import { listBuildings } from "@/lib/api/buildings";
import type { Building } from "@/lib/api/types";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";

export function navigateHref(buildingId: number): string {
  return `/navigate?building=${buildingId}`;
}

function SingleBuildingCard({ building }: { readonly building: Building }) {
  return (
    <Card className="flex flex-col gap-4 p-6 md:flex-row md:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-h3 text-fg-primary">{building.name}</h3>
        {building.address ? (
          <p className="text-small text-fg-secondary">{building.address}</p>
        ) : null}
        {building.description ? (
          <p className="max-w-prose text-small text-fg-secondary">{building.description}</p>
        ) : null}
      </div>
      <Button asChild variant="primary" size="lg">
        <Link href={navigateHref(building.id)}>Start navigating</Link>
      </Button>
    </Card>
  );
}

function BuildingCard({ building }: { readonly building: Building }) {
  return (
    <li>
      <CardLink href={navigateHref(building.id)} className="flex h-full flex-col gap-2">
        <span className="flex items-center justify-between gap-2">
          <span className="text-h3 text-fg-primary">{building.name}</span>
          <ArrowRight aria-hidden="true" className="size-icon-md shrink-0 text-fg-secondary" />
        </span>
        {building.address ? (
          <span className="text-small text-fg-secondary">{building.address}</span>
        ) : null}
      </CardLink>
    </li>
  );
}

/** Landing "Buildings" section with PRD §10.2 loading / empty / error states. */
export function BuildingList() {
  const buildings = useApiResource("buildings", listBuildings);
  const { isAdmin } = useCurrentUser();
  const showSkeleton = useDeferredLoading(
    buildings.status === "loading" && buildings.data === null,
  );

  if (buildings.status === "error" && buildings.data === null) {
    return (
      <Banner
        tone="danger"
        action={
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<RotateCw className="size-icon-sm" />}
            onClick={buildings.retry}
          >
            Retry
          </Button>
        }
      >
        We couldn&apos;t load the buildings.
      </Banner>
    );
  }

  if (buildings.data === null) {
    return showSkeleton ? (
      <div role="status" aria-label="Loading buildings" className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    ) : (
      <div className="h-16" aria-busy="true" />
    );
  }

  if (buildings.data.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          headingLevel={3}
          title="No buildings are available yet."
          action={
            isAdmin ? (
              <Button asChild variant="secondary">
                <Link href="/admin?tab=buildings">Add a building</Link>
              </Button>
            ) : undefined
          }
        />
      </Card>
    );
  }

  const [onlyBuilding] = buildings.data;
  if (buildings.data.length === 1 && onlyBuilding) {
    return <SingleBuildingCard building={onlyBuilding} />;
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {buildings.data.map((building) => (
        <BuildingCard key={building.id} building={building} />
      ))}
    </ul>
  );
}
