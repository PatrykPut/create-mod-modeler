// Ready-made plans offered on an empty canvas.
import {
  DEFAULT_RPM,
  SCHEMA_VERSION,
  type Plan,
  type PlanEdge,
  type PlanNode,
  type Transport,
} from './model/plan'

export interface Example {
  name: string
  description: string
  /** First and last item of the chain, shown as icons. */
  from: string
  to: string
  plan: Plan
}

type Link = [source: string, target: string, item: string, via: Transport]

const examplePlan = (nodes: PlanNode[], links: Link[]): Plan => ({
  schemaVersion: SCHEMA_VERSION,
  settings: { rpm: DEFAULT_RPM, timeUnit: 'minute' },
  nodes,
  edges: links.map(([source, target, item, transport]): PlanEdge => ({
    id: `${source}-${target}`,
    source,
    target,
    item,
    transport,
  })),
})

const BELT: Transport = { type: 'belt', rpm: 128 }
const PIPE: Transport = { type: 'pipe' }

export const EXAMPLES: Example[] = [
  {
    name: 'Iron from cobblestone',
    description: 'Mill it to gravel, wash it, press the nuggets.',
    from: 'minecraft:cobblestone',
    to: 'minecraft:iron_ingot',
    plan: examplePlan(
      [
        {
          id: 'cobblestone',
          kind: 'source',
          item: 'minecraft:cobblestone',
          perMinute: null,
          position: { x: 0, y: 0 },
        },
        {
          id: 'mill',
          kind: 'recipe',
          recipeId: 'create:milling/cobblestone',
          machineId: 'millstone',
          position: { x: 310, y: 0 },
        },
        {
          id: 'wash',
          kind: 'recipe',
          recipeId: 'create:splashing/gravel',
          machineId: 'fan_washing',
          stackSize: 16,
          position: { x: 680, y: 0 },
        },
        {
          id: 'press',
          kind: 'recipe',
          recipeId: 'minecraft:iron_ingot_from_nuggets',
          machineId: 'press_basin',
          target: { item: 'minecraft:iron_ingot', perMinute: 4 },
          position: { x: 1050, y: 0 },
        },
        {
          id: 'power',
          kind: 'power',
          source: 'windmill',
          sails: 128,
          position: { x: 310, y: 360 },
        },
      ],
      [
        ['cobblestone', 'mill', 'minecraft:cobblestone', BELT],
        ['mill', 'wash', 'minecraft:gravel', BELT],
        ['wash', 'press', 'minecraft:iron_nugget', { type: 'chute' }],
      ],
    ),
  },
  {
    name: 'Brass sheets',
    description: 'Smelt crushed copper and zinc, mix them over Blaze Burners.',
    from: 'minecraft:raw_copper',
    to: 'create:brass_sheet',
    plan: examplePlan(
      [
        {
          id: 'crush-copper',
          kind: 'recipe',
          recipeId: 'create:crushing/raw_copper',
          machineId: 'crushing_wheels',
          stackSize: 16,
          position: { x: 0, y: 0 },
        },
        {
          id: 'crush-zinc',
          kind: 'recipe',
          recipeId: 'create:crushing/raw_zinc',
          machineId: 'crushing_wheels',
          stackSize: 16,
          position: { x: 0, y: 330 },
        },
        {
          id: 'smelt-copper',
          kind: 'recipe',
          recipeId: 'create:smelting/copper_ingot_from_crushed',
          machineId: 'fan_blasting',
          stackSize: 16,
          position: { x: 370, y: 0 },
        },
        {
          id: 'smelt-zinc',
          kind: 'recipe',
          recipeId: 'create:smelting/zinc_ingot_from_crushed',
          machineId: 'fan_blasting',
          stackSize: 16,
          position: { x: 370, y: 330 },
        },
        {
          id: 'mix',
          kind: 'recipe',
          recipeId: 'create:mixing/brass_ingot',
          machineId: 'mixer',
          position: { x: 740, y: 130 },
        },
        {
          id: 'press',
          kind: 'recipe',
          recipeId: 'create:pressing/brass_ingot',
          machineId: 'mechanical_press',
          target: { item: 'create:brass_sheet', perMinute: 64 },
          position: { x: 1110, y: 130 },
        },
        {
          id: 'power',
          kind: 'power',
          source: 'steam_engine',
          position: { x: 1110, y: 440 },
        },
      ],
      [
        ['crush-copper', 'smelt-copper', 'create:crushed_raw_copper', BELT],
        ['crush-zinc', 'smelt-zinc', 'create:crushed_raw_zinc', BELT],
        ['smelt-copper', 'mix', 'minecraft:copper_ingot', BELT],
        ['smelt-zinc', 'mix', 'create:zinc_ingot', BELT],
        ['mix', 'press', 'create:brass_ingot', BELT],
      ],
    ),
  },
  {
    name: 'Bread from a wheat farm',
    description: 'Mill the wheat, mix dough with water, bake it in a fan.',
    from: 'minecraft:wheat',
    to: 'minecraft:bread',
    plan: examplePlan(
      [
        {
          id: 'wheat',
          kind: 'source',
          item: 'minecraft:wheat',
          perMinute: null,
          position: { x: 0, y: 0 },
        },
        {
          id: 'water',
          kind: 'source',
          item: 'fluid:minecraft:water',
          perMinute: null,
          position: { x: 310, y: 260 },
        },
        {
          id: 'mill',
          kind: 'recipe',
          recipeId: 'create:milling/wheat',
          machineId: 'millstone',
          position: { x: 310, y: 0 },
        },
        {
          id: 'mix',
          kind: 'recipe',
          recipeId: 'create:mixing/dough_by_mixing',
          machineId: 'mixer',
          position: { x: 680, y: 60 },
        },
        {
          id: 'bake',
          kind: 'recipe',
          recipeId: 'create:smoking/bread',
          machineId: 'fan_smoking',
          stackSize: 16,
          target: { item: 'minecraft:bread', perMinute: 60 },
          position: { x: 1050, y: 60 },
        },
        {
          id: 'power',
          kind: 'power',
          source: 'large_water_wheel',
          position: { x: 1050, y: 360 },
        },
      ],
      [
        ['wheat', 'mill', 'minecraft:wheat', BELT],
        ['mill', 'mix', 'create:wheat_flour', BELT],
        ['water', 'mix', 'fluid:minecraft:water', PIPE],
        ['mix', 'bake', 'create:dough', BELT],
      ],
    ),
  },
]
