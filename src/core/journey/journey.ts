import { SHIFT_TOKEN } from "../exercise/generator";
import { findStroke } from "../layouts/layouts";
import type { Layout } from "../layouts/types";
import { assessKey } from "../learning/keyStats";
import { statOf, type LayoutProgress } from "../learning/progress";
import { unlockProgress } from "../learning/unlockProgress";

/**
 * The journey map: the teaching order drawn as a path of stops. Each stop is
 * one group of keys; the player stands on the last stop they unlocked and
 * walks towards the next one. Stops belong to regions (home row, the reaches,
 * local letters, capitals and marks, numbers) so the long road has chapters.
 *
 * Pure data: the map only reads the learning progress, it never changes it.
 */
export type RegionId = "home" | "reach" | "local" | "capitals" | "numbers";

export const REGIONS: readonly RegionId[] = ["home", "reach", "local", "capitals", "numbers"];

export type StopState = "done" | "current" | "next" | "locked";

export interface JourneyStop {
  index: number;
  keys: string[];
  region: RegionId;
  state: StopState;
  /** Every key of the stop is mastered: the stop gets a star. */
  mastered: boolean;
}

export interface Journey {
  stops: JourneyStop[];
  /** Where the player stands. */
  currentIndex: number;
  /** The stop being walked to, or null when the whole road is done. */
  nextIndex: number | null;
  /** 0..1: share of the active keys that already meet the unlock criteria. */
  readiness: number;
  /** Regions that appear on this road, in order. */
  regions: RegionId[];
}

const isDigit = (c: string) => c >= "0" && c <= "9";

/** Regions follow the road in order: once a chapter starts it lasts until the next one begins. */
export function regionsFor(layout: Layout, order: readonly (readonly string[])[]): RegionId[] {
  const out: RegionId[] = [];
  let region: RegionId = "home";
  for (const group of order) {
    const rows = group.filter((c) => c !== " " && c !== SHIFT_TOKEN).map((c) => findStroke(layout, c)?.key.row ?? 2);
    if (group.some(isDigit)) region = "numbers";
    else if (group.includes(SHIFT_TOKEN)) region = "capitals";
    else if (region === "capitals" || region === "numbers") region = "capitals";
    else if (rows.length > 0 && rows.every((r) => r === 0)) region = "local";
    else if (region === "home" && rows.every((r) => r === 2)) region = "home";
    else region = "reach";
    out.push(region);
  }
  return out;
}

export function buildJourney(
  layout: Layout,
  order: readonly (readonly string[])[],
  progress: LayoutProgress,
  targetMs: number,
): Journey {
  const have = new Set(progress.unlocked);
  const regions = regionsFor(layout, order);
  const reached = order.map((g) => g.every((c) => have.has(c)));
  const firstOpen = reached.indexOf(false);
  const nextIndex = firstOpen === -1 ? null : firstOpen;
  const currentIndex = nextIndex === null ? Math.max(0, order.length - 1) : Math.max(0, nextIndex - 1);
  const stops: JourneyStop[] = order.map((g, index) => {
    const state: StopState =
      index === nextIndex && index > 0 ? "next" : index === currentIndex ? "current" : reached[index] ? "done" : "locked";
    const mastered = reached[index]! && g.every((c) => assessKey(statOf(progress, c), targetMs).level === "mastered");
    return { index, keys: [...g], region: regions[index]!, state, mastered };
  });
  const status = unlockProgress(progress, order, targetMs).keys;
  const readiness = nextIndex === null ? 1 : status.length ? status.filter((k) => k.ready).length / status.length : 0;
  return { stops, currentIndex, nextIndex, readiness, regions: [...new Set(regions)] };
}
