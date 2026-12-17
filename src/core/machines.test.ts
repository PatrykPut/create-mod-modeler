import { describe, expect, it } from 'vitest'
import type { AssemblyStep, AssemblyStepType, Recipe } from '../data/types'
import {
  assemblyMachines,
  MACHINES,
  recipeMachineBlock,
  recipeMachineName,
  unitStressImpact,
} from './machines'

const ending: Recipe = {
  id: 'create_dragons_plus:ending/end_stone_from_cobblestone',
  type: 'fan_processing',
  inputs: [{ item: 'minecraft:cobblestone', amount: 1 }],
  outputs: [{ item: 'minecraft:end_stone', amount: 1, chance: 1 }],
  fan: { mode: 'Ending', catalyst: 'Dragon Head or Dragon Breath' },
}
const conditions = { rpm: 64, stackSize: 16, parallelStacks: 2 }

const step = (type: AssemblyStepType): AssemblyStep => ({ type, inputs: [] })
const assembly = (loops: number, ...steps: AssemblyStep[]): Recipe => ({
  id: 'create:sequenced_assembly/x',
  type: 'sequenced_assembly',
  inputs: [],
  outputs: [],
  assembly: { transitional: 'create:incomplete', loops, steps },
})
const at256 = { rpm: 256, stackSize: 1, parallelStacks: 1 }

describe('sequenced assembly', () => {
  it('runs at the pace of its slowest step', () => {
    // sturdy sheet: spout (21 ticks) and two presses (10 ticks at 256 RPM)
    const sturdy = assembly(
      1,
      step('filling'),
      step('pressing'),
      step('pressing'),
    )
    expect(MACHINES.sequenced_assembly.runsPerMinute(sturdy, at256)).toBe(
      1200 / 21,
    )
  })

  it('takes one pass per loop', () => {
    // precision mechanism: three deployers (6 ticks at 256 RPM), 5 loops
    const precision = assembly(
      5,
      step('deploying'),
      step('deploying'),
      step('deploying'),
    )
    expect(MACHINES.sequenced_assembly.runsPerMinute(precision, at256)).toBe(
      200 / 5,
    )
  })

  it('is built from one machine per step, stressed by the kinetic ones', () => {
    const recipe = assembly(
      1,
      step('filling'),
      step('pressing'),
      step('deploying'),
      step('cutting'),
    )
    expect(assemblyMachines(recipe)).toEqual([
      'spout',
      'mechanical_press',
      'deployer',
      'mechanical_saw',
    ])
    expect(unitStressImpact('sequenced_assembly', recipe)).toBe(0 + 8 + 4 + 4)
    expect(recipeMachineBlock('sequenced_assembly', recipe)).toBe(
      'create:spout',
    )
  })

  it('counts the crafters of a grid as one unit', () => {
    const grid = { ...assembly(1), type: 'mechanical_crafting', gridSize: 9 }
    expect(unitStressImpact('mechanical_crafter', grid as Recipe)).toBe(18)
  })
})

describe('addon fan', () => {
  it('processes as fast as the fans of Create', () => {
    expect(MACHINES.fan_addon.runsPerMinute(ending, conditions)).toBe(
      MACHINES.fan_washing.runsPerMinute(ending, conditions),
    )
  })

  it('is named after the processing mode of the recipe', () => {
    expect(recipeMachineName('fan_addon', ending)).toBe('Encased Fan (Ending)')
    expect(recipeMachineName('fan_washing', ending)).toBe(
      'Encased Fan (Washing)',
    )
  })
})
