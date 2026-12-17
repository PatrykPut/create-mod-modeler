import { describe, expect, it } from 'vitest'
import data from '../data/create-6.0.10.json'
import type { GameData } from '../data/types'
import { createCatalog } from './catalog'
import { searchRecipes } from './search'

const catalog = createCatalog(data as GameData)
const search = (query: string) =>
  searchRecipes(catalog, catalog.options(), query)
const mainOutput = (o: { recipe: { outputs: { item: string }[] } }) =>
  o.recipe.outputs[0].item

describe('searchRecipes', () => {
  it('lists recipes that make the item before those that use it', () => {
    const { makes, uses } = search('brass ingot')
    expect(makes.map(mainOutput)).toContain('create:brass_ingot')
    expect(makes.every((o) => mainOutput(o) === 'create:brass_ingot')).toBe(
      true,
    )
    expect(uses.map(mainOutput)).toContain('create:brass_sheet')
    // mixing first, packing nuggets after it
    expect(makes[0].recipe.id).toBe('create:mixing/brass_ingot')
  })

  it('puts exact names before longer ones', () => {
    const names = search('Andesite Alloy').makes.map(mainOutput)
    expect(names[0]).toBe('create:andesite_alloy')
    expect(names).toContain('create:andesite_alloy_block')
  })

  it('puts by-products behind main products', () => {
    const { makes } = search('flint')
    const byProduct = makes.findIndex(
      (o) => mainOutput(o) !== 'minecraft:flint',
    )
    const lastMain = makes.findLastIndex(
      (o) => mainOutput(o) === 'minecraft:flint',
    )
    expect(byProduct).toBeGreaterThan(-1)
    expect(lastMain).toBeLessThan(byProduct)
  })

  it('returns everything without a query and nothing for nonsense', () => {
    expect(search(' ').makes).toHaveLength(catalog.options().length)
    expect(search('qqqq')).toEqual({ makes: [], uses: [] })
  })
})
