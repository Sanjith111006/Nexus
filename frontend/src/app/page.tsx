import Link from "next/link";
import { Accessibility, Layers, RadioTower, type LucideIcon } from "lucide-react";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/Button";
import { BuildingList } from "./BuildingList";
import { PlanPreview } from "./PlanPreview";

const FEATURES: readonly { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Layers,
    title: "Multi-floor",
    text: "Routes cross floors by stairs or elevator, with every floor change called out.",
  },
  {
    icon: Accessibility,
    title: "Accessible",
    text: "Wheelchair routes never use stairs, and NEXUS tells you when no accessible route exists.",
  },
  {
    icon: RadioTower,
    title: "Live rerouting",
    text: "If a corridor closes while you're on your way, your route updates on its own.",
  },
];

/** `/` Landing — content page, 960 px column (PRD §6.1, DESIGN.md §12.1). */
export default function LandingPage() {
  return (
    <PageShell width="landing" className="flex flex-col gap-16">
      <section aria-labelledby="landing-title" className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <h1 id="landing-title" className="text-display-mobile text-fg-primary md:text-display">
            Find any room. Every floor.
          </h1>
          <p className="max-w-prose text-body text-fg-secondary">
            NEXUS gives you step-by-step indoor directions across floors, with accessible routes and
            live updates when a corridor closes.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="primary" size="lg">
              <Link href="/navigate">Start navigating</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/explore">Explore the building</Link>
            </Button>
          </div>
        </div>
        <PlanPreview />
      </section>

      <section aria-labelledby="buildings-title" className="flex flex-col gap-4">
        <h2 id="buildings-title" className="text-h2 text-fg-primary">
          Buildings
        </h2>
        <BuildingList />
      </section>

      <section aria-label="Features">
        <ul className="grid gap-6 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex flex-col gap-2">
              <Icon aria-hidden="true" className="size-icon-lg text-fg-secondary" />
              <h3 className="text-h3 text-fg-primary">{title}</h3>
              <p className="text-small text-fg-secondary">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line-subtle pt-6 text-small text-fg-secondary">
        <Link href="/algorithms" className="underline-offset-2 hover:underline">
          Compare routing algorithms
        </Link>
        <span>NEXUS indoor navigation</span>
      </footer>
    </PageShell>
  );
}
