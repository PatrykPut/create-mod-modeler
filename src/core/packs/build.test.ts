import { describe, expect, it } from 'vitest'
import type { GameData } from '../../data/types'
import type { TagEntries } from '../gamedata/tags'
import type { PackArchive } from './archive'
import { buildPacks, mergeGameData } from './build'

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

const base: GameData = {
  meta: { create: '6.0.10', minecraft: '1.21.1', createTag: 'x' },
  items: {
    'minecraft:iron_ingot': {
      id: 'minecraft:iron_ingot',
      name: 'Iron Ingot',
      icon: 'textures/minecraft/iron_ingot.png',
    },
    'create:zinc_ingot': {
      id: 'create:zinc_ingot',
      name: 'Zinc Ingot',
      icon: 'textures/create/zinc_ingot.png',
    },
    'create:crushed_raw_zinc': {
      id: 'create:crushed_raw_zinc',
      name: 'Crushed Zinc Ore',
    },
  },
  tags: {},
  recipes: [
    {
      id: 'create:crushing/raw_zinc',
      type: 'crushing',
      inputs: [{ item: 'create:raw_zinc', amount: 1 }],
      outputs: [{ item: 'create:crushed_raw_zinc', amount: 1, chance: 1 }],
    },
  ],
}

const baseTags = {
  'item:c:ingots/zinc': ['create:zinc_ingot'],
  'item:c:ingots/iron': ['minecraft:iron_ingot'],
}

function archive(parts: Partial<PackArchive>): PackArchive {
  return {
    mods: [],
    namespaces: [],
    recipes: {},
    tags: [],
    lang: {},
    models: {},
    textures: {},
    ...parts,
  }
}

const additions = archive({
  mods: [{ id: 'createaddition', name: 'Crafts & Additions', version: '1' }],
  namespaces: ['createaddition'],
  recipes: {
    'createaddition:pressing/iron_plate': {
      type: 'create:pressing',
      ingredients: [{ tag: 'c:ingots/iron' }],
      results: [{ id: 'createaddition:iron_sheet', count: 1 }],
    },
    'createaddition:mixing/alloy': {
      type: 'create:mixing',
      heat_requirement: 'heated',
      ingredients: [
        { tag: 'c:ingots/zinc' },
        {
          type: 'neoforge:single',
          fluid: 'createaddition:seed_oil',
          amount: 100,
        },
      ],
      results: [{ id: 'createaddition:alloy', count: 2 }],
    },
    'createaddition:compat/other': {
      'neoforge:conditions': [
        { type: 'neoforge:mod_loaded', modid: 'othermod' },
      ],
      type: 'create:milling',
      ingredients: [{ item: 'othermod:x' }],
      results: [{ id: 'othermod:y' }],
    },
    'createaddition:compat/second_pack': {
      'neoforge:conditions': [
        { type: 'neoforge:mod_loaded', modid: 'secondmod' },
      ],
      type: 'create:milling',
      ingredients: [{ item: 'secondmod:rock' }],
      results: [{ id: 'createaddition:dust' }],
    },
    'createaddition:rolling/iron_rod': {
      type: 'createaddition:rolling',
      input: { tag: 'c:ingots/iron' },
      result: { id: 'createaddition:iron_rod', count: 2 },
    },
    'createaddition:sequenced/x': { type: 'create:sequenced_assembly' },
    'createaddition:crafting/alloy_block': {
      type: 'minecraft:crafting_shaped',
      pattern: ['AAA', 'AAA', 'AAA'],
      key: { A: { item: 'createaddition:alloy' } },
      result: { id: 'createaddition:alloy_block', count: 1 },
    },
    // overrides Create's recipe, like a datapack
    'create:crushing/raw_zinc': {
      type: 'create:crushing',
      ingredients: [{ item: 'create:raw_zinc' }],
      results: [{ id: 'create:crushed_raw_zinc', count: 2 }],
    },
  },
  tags: [
    {
      kind: 'item',
      tag: 'c:ingots/zinc',
      json: { values: ['createaddition:zinc_ingot_alt'] },
    },
  ],
  lang: {
    'item.createaddition.iron_sheet': 'Iron Sheet',
    'item.createaddition.alloy': 'Alloy',
    'block.createaddition.alloy_block': 'Alloy Block',
    'item.createaddition.zinc_ingot_alt': 'Other Zinc',
    'fluid.createaddition.seed_oil': 'Seed Oil',
    'item.createaddition.seed_oil_bucket': 'Seed Oil Bucket',
  },
  models: {
    'createaddition:item/alloy_block': {
      parent: 'createaddition:block/alloy_block',
    },
    'createaddition:block/alloy_block': {
      parent: 'minecraft:block/cube_all',
      textures: { all: 'createaddition:block/alloy_side' },
    },
  },
  textures: {
    'createaddition:item/iron_sheet': PNG,
    'createaddition:item/seed_oil_bucket': PNG,
    'createaddition:block/alloy_side': PNG,
  },
})

const second = archive({
  mods: [{ id: 'secondmod', name: 'Second', version: '1' }],
  namespaces: ['secondmod'],
  recipes: {
    'secondmod:milling/rock': {
      type: 'create:milling',
      ingredients: [{ item: 'secondmod:rock' }],
      results: [{ id: 'minecraft:gravel' }],
    },
    'secondmod:sequenced_assembly/gear': {
      type: 'create:sequenced_assembly',
      ingredient: { item: 'secondmod:rock' },
      transitional_item: { id: 'secondmod:incomplete_gear' },
      results: [{ id: 'secondmod:gear' }],
      loops: 2,
      sequence: [
        {
          type: 'create:deploying',
          ingredients: [
            { item: 'secondmod:incomplete_gear' },
            { item: 'minecraft:iron_ingot' },
          ],
          results: [{ id: 'secondmod:incomplete_gear' }],
        },
      ],
    },
  },
})

describe('buildPacks', () => {
  const built = buildPacks(
    [
      { id: 'additions', archive: additions },
      { id: 'second', archive: second },
    ],
    base,
    baseTags,
  )
  const recipe = (id: string) => built.data.recipes.find((r) => r.id === id)

  it("normalizes recipes of Create's types with the base tags", () => {
    expect(recipe('createaddition:pressing/iron_plate')).toEqual({
      id: 'createaddition:pressing/iron_plate',
      type: 'pressing',
      inputs: [{ item: 'minecraft:iron_ingot', amount: 1 }],
      outputs: [{ item: 'createaddition:iron_sheet', amount: 1, chance: 1 }],
    })
    expect(built.recipePack['createaddition:pressing/iron_plate']).toBe(
      'additions',
    )
    expect(built.recipePack['secondmod:milling/rock']).toBe('second')
  })

  it('merges tag files of the packs into the base tags', () => {
    expect(recipe('createaddition:mixing/alloy')?.inputs).toEqual([
      { item: '#c:ingots/zinc', amount: 1 },
      { item: 'fluid:createaddition:seed_oil', amount: 100 },
    ])
    expect(built.data.tags['#c:ingots/zinc']).toEqual([
      'create:zinc_ingot',
      'createaddition:zinc_ingot_alt',
    ])
    expect(built.data.items['#c:ingots/zinc']).toEqual({
      id: '#c:ingots/zinc',
      name: 'Zinc Ingot / Other Zinc',
      icon: 'textures/create/zinc_ingot.png',
    })
  })

  it('reads sequenced assembly and names its unfinished item', () => {
    expect(recipe('secondmod:sequenced_assembly/gear')).toMatchObject({
      type: 'sequenced_assembly',
      inputs: [
        { item: 'secondmod:rock', amount: 1 },
        { item: 'minecraft:iron_ingot', amount: 2 },
      ],
      assembly: { transitional: 'secondmod:incomplete_gear', loops: 2 },
    })
    expect(built.data.items['secondmod:incomplete_gear']).toBeDefined()
  })

  it('keeps recipes whose conditions hold for the loaded packs', () => {
    expect(recipe('createaddition:compat/second_pack')).toBeDefined()
    expect(recipe('createaddition:compat/other')).toBeUndefined()
  })

  it('derives compacting from crafting and bucket filling for pack fluids', () => {
    expect(recipe('createaddition:crafting/alloy_block')).toMatchObject({
      type: 'compacting',
      inputs: [{ item: 'createaddition:alloy', amount: 9 }],
    })
    expect(
      recipe('derived:filling/createaddition/seed_oil')?.outputs[0].item,
    ).toBe('createaddition:seed_oil_bucket')
  })

  it('reports what it skipped, per pack and reason', () => {
    expect(built.reports).toEqual([
      {
        id: 'additions',
        recipes: 7,
        skipped: {
          'condition not met': 1,
          'unknown type createaddition:rolling': 1,
          'unsupported ingredients': 1,
        },
      },
      { id: 'second', recipes: 2, skipped: {} },
    ])
  })

  it('names new items from the packs and leaves base items alone', () => {
    expect(built.data.items['createaddition:iron_sheet'].name).toBe(
      'Iron Sheet',
    )
    expect(built.data.items['fluid:createaddition:seed_oil'].name).toBe(
      'Seed Oil',
    )
    expect(built.data.items['secondmod:rock'].name).toBe('Rock')
    expect(built.data.items['minecraft:iron_ingot']).toBeUndefined()
  })

  it('finds icons by item texture, bucket texture or the item model', () => {
    expect(built.icons['createaddition:iron_sheet']).toBe(PNG)
    expect(built.icons['fluid:createaddition:seed_oil']).toBe(PNG)
    expect(built.icons['createaddition:alloy_block']).toBe(PNG)
    expect(built.icons['createaddition:alloy']).toBeUndefined()
  })
})

describe('addon fan processing', () => {
  const dragons = archive({
    mods: [{ id: 'create_dragons_plus', name: 'Dragons Plus', version: '1' }],
    namespaces: ['create_dragons_plus'],
    recipes: {
      'create_dragons_plus:ending/end_stone_from_cobblestone': {
        type: 'create_dragons_plus:ending',
        ingredients: [{ item: 'minecraft:cobblestone' }],
        results: [{ id: 'minecraft:end_stone' }],
      },
      'create_dragons_plus:freezing/packed_ice_from_ice': {
        type: 'create_dragons_plus:freezing',
        ingredients: [{ item: 'minecraft:ice' }],
        results: [{ id: 'minecraft:packed_ice' }],
      },
    },
    tags: [
      {
        kind: 'block',
        tag: 'create_dragons_plus:fan_processing_catalysts/ending',
        json: { values: [] },
      },
      {
        kind: 'fluid',
        tag: 'create_dragons_plus:fan_processing_catalysts/ending',
        json: {
          values: [
            'create_dragons_plus:flowing_dragon_breath',
            'create_dragons_plus:dragon_breath',
          ],
        },
      },
    ],
  })
  const nuclear = archive({
    mods: [{ id: 'createnuclear', name: 'Create Nuclear', version: '1' }],
    namespaces: ['createnuclear'],
    recipes: {
      'createnuclear:enriched/enriched_yellowcake': {
        type: 'createnuclear:enriched',
        ingredients: [{ item: 'createnuclear:yellowcake' }],
        results: [{ id: 'createnuclear:enriched_yellowcake' }],
      },
      'createnuclear:snow_powder/cooled_nitrogen': {
        type: 'createnuclear:snow_powder',
        ingredients: [{ item: 'createnuclear:nitrogen_concentrate' }],
        results: [{ id: 'createnuclear:cooled_nitrogen_concentrate' }],
      },
    },
    tags: [
      {
        kind: 'block',
        tag: 'createnuclear:fan_processing_catalysts/enriched',
        json: {
          values: [
            'createnuclear:enriching_fire',
            'createnuclear:enriching_campfire',
          ],
        },
      },
      {
        kind: 'block',
        tag: 'createnuclear:fan_processing_catalysts/snow_powder',
        json: { values: ['minecraft:powder_snow'] },
      },
    ],
    lang: {
      'block.createnuclear.enriching_fire': 'Enriching Fire',
      'block.createnuclear.enriching_campfire': 'Enriching Campfire',
    },
  })
  const built = buildPacks(
    [
      { id: 'dragons', archive: dragons },
      { id: 'nuclear', archive: nuclear },
    ],
    base,
    baseTags,
  )
  const recipe = (id: string) => built.data.recipes.find((r) => r.id === id)

  it('runs addon fan types on the fan, with the catalyst the addon checks in code', () => {
    expect(
      recipe('create_dragons_plus:ending/end_stone_from_cobblestone'),
    ).toEqual({
      id: 'create_dragons_plus:ending/end_stone_from_cobblestone',
      type: 'fan_processing',
      inputs: [{ item: 'minecraft:cobblestone', amount: 1 }],
      outputs: [{ item: 'minecraft:end_stone', amount: 1, chance: 1 }],
      fan: { mode: 'Ending', catalyst: 'Dragon Head or Dragon Breath' },
    })
    expect(
      recipe('create_dragons_plus:freezing/packed_ice_from_ice')?.fan,
    ).toEqual({ mode: 'Freezing', catalyst: 'Powder Snow' })
  })

  it('finds fan types of other addons by their catalyst tags', () => {
    expect(recipe('createnuclear:enriched/enriched_yellowcake')?.fan).toEqual({
      mode: 'Enriched',
      catalyst: 'Enriching Fire or Enriching Campfire',
    })
    expect(recipe('createnuclear:snow_powder/cooled_nitrogen')?.fan).toEqual({
      mode: 'Snow Powder',
      catalyst: 'Powder Snow',
    })
  })

  it('reports nothing skipped', () => {
    expect(built.reports.map((r) => r.skipped)).toEqual([{}, {}])
  })
})

describe('mergeGameData', () => {
  it('adds pack data to the base; pack recipes replace base recipes with their id', () => {
    const built = buildPacks([{ id: 'a', archive: additions }], base, baseTags)
    const merged = mergeGameData(base, built.data)
    const crushing = merged.recipes.filter(
      (r) => r.id === 'create:crushing/raw_zinc',
    )
    expect(crushing).toHaveLength(1)
    expect(crushing[0].outputs[0].amount).toBe(2)
    expect(merged.items['create:zinc_ingot']).toBe(
      base.items['create:zinc_ingot'],
    )
    expect(merged.items['createaddition:alloy'].name).toBe('Alloy')
    expect(merged.meta).toBe(base.meta)
  })
})

describe('with the shipped base data', () => {
  it('resolves Create recipes of an addon against the generated base tags', async () => {
    const data = (await import('../../data/create-6.0.10.json'))
      .default as GameData
    const tags = (await import('../../data/tags-1.21.1.json'))
      .default as TagEntries
    const built = buildPacks(
      [
        {
          id: 'x',
          archive: archive({
            namespaces: ['x'],
            recipes: {
              'x:pressing/zinc_sheet': {
                type: 'create:pressing',
                ingredients: [{ tag: 'c:ingots/zinc' }],
                results: [{ id: 'x:zinc_sheet' }],
              },
            },
          }),
        },
      ],
      data,
      tags,
    )
    expect(built.data.recipes[0].inputs).toEqual([
      { item: 'create:zinc_ingot', amount: 1 },
    ])
    expect(mergeGameData(data, built.data).recipes).toHaveLength(
      data.recipes.length + 1,
    )
  })
})
