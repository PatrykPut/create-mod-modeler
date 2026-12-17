import type { Position } from '../core/model/plan'

/** Rough size of a node; the real one depends on its ports. */
export const NODE_WIDTH = 290
export const NODE_HEIGHT = 190
/** Horizontal room for the belt and its label between two steps. */
export const STEP_GAP = 80
const MARGIN = 30

/** The wanted position, moved down until it does not cover another node. */
export function freeSpot(wanted: Position, taken: Position[]): Position {
  const spot = { ...wanted }
  for (;;) {
    const hit = taken.find(
      (p) =>
        Math.abs(p.x - spot.x) < NODE_WIDTH &&
        Math.abs(p.y - spot.y) < NODE_HEIGHT,
    )
    if (!hit) return spot
    spot.y = hit.y + NODE_HEIGHT + MARGIN
  }
}
