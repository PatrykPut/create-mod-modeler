import { expect, it } from 'vitest'
import { freeSpot } from './placement'

it('keeps a free position', () => {
  expect(freeSpot({ x: 0, y: 0 }, [{ x: 400, y: 0 }])).toEqual({ x: 0, y: 0 })
})

it('moves down past every node in the way', () => {
  const taken = [
    { x: 10, y: 0 },
    { x: -10, y: 220 },
  ]
  const spot = freeSpot({ x: 0, y: 0 }, taken)
  expect(spot.x).toBe(0)
  expect(spot.y).toBeGreaterThanOrEqual(410)
})
