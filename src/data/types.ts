// Shape of the generated data file (scripts/data/build.ts → src/data/create-6.0.10.json).

export type RecipeType =
  | 'crushing'
  | 'milling'
  | 'splashing'
  | 'haunting'
  | 'pressing'
  | 'compacting'
  | 'mixing'
  | 'cutting'
  | 'deploying'
  | 'item_application'
  | 'sandpaper_polishing'
  | 'filling'
  | 'emptying'
  | 'mechanical_crafting'
  | 'smelting'
  | 'blasting'
  | 'smoking'
  /** An addon's own fan processing type, e.g. Dragons Plus "ending"; see `Recipe.fan`. */
  | 'fan_processing'
  /** Several machines on a belt work one item in turn; see `Recipe.assembly`. */
  | 'sequenced_assembly'

/** Recipe types a sequenced assembly step can be (IAssemblyRecipe implementations). */
export type AssemblyStepType = 'deploying' | 'pressing' | 'filling' | 'cutting'

export interface AssemblyStep {
  type: AssemblyStepType
  /** Used up per pass, besides the item being assembled. */
  inputs: Ingredient[]
  /** Deploying: held item that is not used up. */
  tool?: ResourceId
  /** Ticks, as given in the step's JSON (cutting). */
  processingTime?: number
}

export interface Assembly {
  /** The unfinished item that travels between the steps. */
  transitional: ResourceId
  /** How often the item passes the whole sequence. */
  loops: number
  steps: AssemblyStep[]
}

export type HeatRequirement = 'heated' | 'superheated'

/**
 * A resource id. Items: "minecraft:gravel". Fluids: "fluid:minecraft:water" (amounts in mB).
 * Tags with several members: "#minecraft:planks" / "fluid:#c:milk" — any member fits.
 */
export type ResourceId = string

export interface ItemInfo {
  id: ResourceId
  name: string
  /** Path relative to the app base, e.g. "textures/minecraft/gravel.png". */
  icon?: string
  /** The icon is a 64 px isometric render of the block model, not a 16 px texture. */
  rendered?: boolean
}

export interface Ingredient {
  item: ResourceId
  amount: number
}

export interface Result {
  item: ResourceId
  amount: number
  /** 1 for guaranteed outputs. Sequenced assembly: share of its result weight. */
  chance: number
}

export interface Recipe {
  /** Recipe id, e.g. "create:milling/cobblestone". */
  id: string
  type: RecipeType
  inputs: Ingredient[]
  outputs: Result[]
  /** Ticks, as given in the recipe JSON. Absent when the machine uses its default. */
  processingTime?: number
  heat?: HeatRequirement
  /** Deploying: item held by the deployer that is not used up. */
  tool?: ResourceId
  /** Mechanical crafting: number of crafters in the grid. */
  gridSize?: number
  /** Set for recipes Create derives from vanilla ones (e.g. 3×3 crafting → compacting). */
  derivedFrom?: string
  /** Addon fan processing: the mode and what has to sit in the air current. */
  fan?: FanProcessing
  /** Sequenced assembly: its steps. `inputs` already holds the steps' inputs × loops. */
  assembly?: Assembly
}

export interface FanProcessing {
  /** e.g. "Ending" */
  mode: string
  /** e.g. "Dragon Head or Dragon Breath"; absent when the addon names none. */
  catalyst?: string
}

export interface GameData {
  meta: {
    create: string
    minecraft: string
    createTag: string
  }
  /** Items, fluids and multi-member tags used by the recipes. */
  items: Record<ResourceId, ItemInfo>
  /** Members of every multi-member tag in `items`. */
  tags: Record<ResourceId, ResourceId[]>
  recipes: Recipe[]
}
