import { describe, expect, it } from 'vitest'
import data from '../data/create-6.0.10.json'
import type { GameData } from '../data/types'
import { createCatalog } from './catalog'
import { analyze } from './derive'
import { EXAMPLES } from './examples'
import { removeInvalidSources } from './sources'

const catalog = createCatalog(data as GameData)

describe.each(EXAMPLES)('example "$name"', ({ plan, to }) => {
  const analysis = analyze(plan, catalog)

  it('uses existing recipes on machines that run them', () => {
    for (const node of plan.nodes)
      if (node.kind === 'recipe') {
        const recipe = catalog.recipe(node.recipeId)
        expect(recipe, node.recipeId).toBeDefined()
        expect(catalog.machinesFor(recipe!)).toContain(node.machineId)
      }
    expect(removeInvalidSources(plan).removed).toEqual([])
  })

  it('works out without shortages, bottlenecks or missing power', () => {
    const { ok, nodes, summary } = analysis
    expect(ok).toBe(true)
    expect(summary.shortage).toEqual([])
    expect(summary.bottlenecks).toEqual([])
    expect(summary.capacity).toBeGreaterThanOrEqual(summary.stress)
    expect(summary.products.map((p) => p.item)).toContain(to)
    for (const { warning } of Object.values(nodes))
      expect(warning).toBeUndefined()
  })
})
