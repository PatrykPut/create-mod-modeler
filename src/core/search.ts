// Recipe search: what makes the searched item comes before what merely uses it.
import type { Catalog, RecipeOption } from './catalog'

/** 0 = exact name, 1 = name starts with it, 2 = name or id contains it; undefined = no match. */
export function matchRank(
  catalog: Catalog,
  query: string,
  item: string,
): number | undefined {
  const q = query.trim().toLowerCase()
  const name = catalog.item(item).name.toLowerCase()
  if (name === q) return 0
  if (name.startsWith(q)) return 1
  return name.includes(q) || item.includes(q) ? 2 : undefined
}

// a by-product ranks behind every recipe that has the item as its main output
const BY_PRODUCT = 3
// packing nuggets or blocks is rarely how an item is made, so it comes after real recipes
const FROM_CRAFTING = 0.5

export interface RecipeMatches {
  /** Recipes with a matching output, best match first. */
  makes: RecipeOption[]
  /** Other recipes with a matching input. */
  uses: RecipeOption[]
}

export function searchRecipes(
  catalog: Catalog,
  pool: RecipeOption[],
  query: string,
): RecipeMatches {
  if (!query.trim()) return { makes: pool, uses: [] }
  const makes: { option: RecipeOption; rank: number }[] = []
  const uses: typeof makes = []
  for (const option of pool) {
    const { inputs, outputs } = option.recipe
    const best = (items: string[], penalty: number) =>
      Math.min(
        ...items.map(
          (item, i) =>
            (matchRank(catalog, query, item) ?? Infinity) +
            (i > 0 ? penalty : 0),
        ),
      )
    const made = best(
      outputs.map((o) => o.item),
      BY_PRODUCT,
    )
    if (made < Infinity) {
      const penalty =
        option.recipe.derivedFrom === 'crafting' ? FROM_CRAFTING : 0
      makes.push({ option, rank: made + penalty })
      continue
    }
    const used = best(
      inputs.map((i) => i.item),
      0,
    )
    if (used < Infinity) uses.push({ option, rank: used })
  }
  const ranked = (list: typeof makes) =>
    list.sort((a, b) => a.rank - b.rank).map(({ option }) => option)
  return { makes: ranked(makes), uses: ranked(uses) }
}
