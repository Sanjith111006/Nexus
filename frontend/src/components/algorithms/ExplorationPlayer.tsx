"use client";

import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { useEffect, useState } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/cn";

export interface ExplorationPlayerProps {
  readonly exploredNodeIds: readonly number[];
  readonly reducedMotion?: boolean;
  readonly onProgressChange: (exploredNodeIds: readonly number[]) => void;
  readonly className?: string;
}

const STEP_INTERVAL_MS = 150;

/** Controls a deterministic, synchronised explored-node overlay for the algorithm map. */
export function ExplorationPlayer({
  exploredNodeIds,
  reducedMotion = false,
  onProgressChange,
  className,
}: ExplorationPlayerProps) {
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const isComplete = step >= exploredNodeIds.length;

  useEffect(() => {
    setStep(0);
    setIsPlaying(false);
  }, [exploredNodeIds]);

  useEffect(() => {
    onProgressChange(exploredNodeIds.slice(0, step));
  }, [exploredNodeIds, onProgressChange, step]);

  useEffect(() => {
    if (!isPlaying || reducedMotion || isComplete) {
      return undefined;
    }
    const interval = window.setInterval(() => {
      setStep((current) => Math.min(current + 1, exploredNodeIds.length));
    }, STEP_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [exploredNodeIds.length, isComplete, isPlaying, reducedMotion]);

  useEffect(() => {
    if (isComplete) {
      setIsPlaying(false);
    }
  }, [isComplete]);

  if (exploredNodeIds.length === 0) {
    return null;
  }

  function restart() {
    setStep(0);
    setIsPlaying(false);
  }

  function playOrPause() {
    if (isComplete) {
      setStep(0);
    }
    setIsPlaying((playing) => !playing || isComplete);
  }

  return (
    <div className={cn("surface-map-overlay flex items-center gap-2 rounded-md p-2", className)} aria-label="Exploration playback controls">
      {!reducedMotion ? (
        <IconButton
          label={isPlaying ? "Pause exploration" : "Play exploration"}
          icon={isPlaying ? <Pause /> : <Play />}
          onClick={playOrPause}
        />
      ) : null}
      <IconButton label="Show next explored node" icon={<StepForward />} onClick={() => setStep((current) => Math.min(current + 1, exploredNodeIds.length))} disabled={isComplete} />
      <IconButton label="Restart exploration" icon={<RotateCcw />} onClick={restart} disabled={step === 0} />
      <span className="ml-1 text-caption text-fg-secondary" aria-live="polite">
        {step} of {exploredNodeIds.length} explored
      </span>
    </div>
  );
}
