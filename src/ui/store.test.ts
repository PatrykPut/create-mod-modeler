import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyPlan, type Plan } from '../core/model/plan'
import { migrate, uniqueName, usePlanStore } from './store'

const plan: Plan = { ...emptyPlan(), settings: { rpm: 64, timeUnit: 'hour' } }
const store = usePlanStore.getState

describe('migrate', () => {
  it('turns the single plan of version 1 into the first named plan', () => {
    const { currentId, library } = migrate({ plan }, 1)
    expect(library[currentId]).toMatchObject({ name: 'My plan', plan })
    expect(Object.keys(library)).toHaveLength(1)
  })

  it('removes sources from version 2 that no farm or generator makes', () => {
    const boat: Plan = {
      ...plan,
      nodes: [
        {
          id: 'b',
          kind: 'source',
          item: 'minecraft:acacia_boat',
          perMinute: 1,
          position: { x: 0, y: 0 },
        },
      ],
    }
    const saved = { id: 'x', name: 'Boats', updatedAt: 1, plan: boat }
    const { library } = migrate({ currentId: 'x', library: { x: saved } }, 2)
    expect(library.x.plan.nodes).toEqual([])
    expect(library.x.name).toBe('Boats')
  })
})

describe('uniqueName', () => {
  it('numbers names that are taken', () => {
    expect(uniqueName('Iron', [])).toBe('Iron')
    expect(uniqueName('Iron', ['Iron', 'Iron (2)'])).toBe('Iron (3)')
  })
})

describe('plan library', () => {
  beforeEach(() => store().importPlan('Start', emptyPlan()))

  it('keeps edits of the open plan in the library', () => {
    store().updateSettings({ rpm: 32 })
    const { currentId, library } = store()
    expect(library[currentId].plan.settings.rpm).toBe(32)
  })

  it('switches, duplicates and deletes plans', () => {
    const first = store().currentId
    const name = store().library[first].name
    store().updateSettings({ rpm: 16 })
    store().duplicatePlan(first)
    const copy = store().currentId
    expect(store().library[copy].name).toBe(`${name} copy`)
    expect(store().plan.settings.rpm).toBe(16)

    store().updateSettings({ rpm: 128 })
    store().openPlan(first)
    expect(store().plan.settings.rpm).toBe(16)

    store().deletePlan(first)
    expect(store().library[first]).toBeUndefined()
    expect(store().currentId).not.toBe(first)
  })

  it('imports a plan under a free name and opens it', () => {
    store().importPlan('Start', plan)
    expect(store().library[store().currentId].name).toMatch(/^Start \(\d+\)$/)
    expect(store().plan).toEqual(plan)
  })
  it('opens an example in place of an empty plan, but keeps a used one', () => {
    const example: Plan = {
      ...emptyPlan(),
      nodes: [
        {
          id: 'p',
          kind: 'power',
          source: 'windmill',
          position: { x: 0, y: 0 },
        },
      ],
    }
    const empty = store().currentId
    store().openExample('Example', example)
    const first = store().currentId
    expect(store().library[empty]).toBeUndefined()
    expect(store().plan).toEqual(example)

    store().openExample('Example', example)
    expect(store().library[first]).toBeDefined()
    expect(store().library[store().currentId].name).toBe('Example (2)')
  })
})

describe('undo and redo', () => {
  const at = { x: 0, y: 0 }
  const rpm = () => store().plan.settings.rpm
  beforeEach(() => {
    vi.useFakeTimers()
    store().importPlan('Undo', emptyPlan())
  })
  afterEach(() => vi.useRealTimers())

  it('steps back and forth through changes of the plan', () => {
    const id = store().addSourceNode('minecraft:cobblestone', at)
    vi.advanceTimersByTime(2000)
    store().updateSettings({ rpm: 32 })
    store().undo()
    expect(rpm()).toBe(256)
    expect(store().plan.nodes.map((n) => n.id)).toEqual([id])
    store().undo()
    expect(store().plan.nodes).toEqual([])
    // the library keeps what is on screen
    expect(store().library[store().currentId].plan).toBe(store().plan)
    store().redo()
    store().redo()
    expect(rpm()).toBe(32)
    expect(store().plan.nodes).toHaveLength(1)
  })

  it('does nothing without history', () => {
    const before = store().plan
    store().undo()
    store().redo()
    expect(store().plan).toBe(before)
  })

  it('drops what was undone once something new changes', () => {
    store().updateSettings({ rpm: 32 })
    store().undo()
    store().updateSettings({ timeUnit: 'hour' })
    store().redo()
    expect(rpm()).toBe(256)
    expect(store().plan.settings.timeUnit).toBe('hour')
  })

  it('takes a drag or typing into one field as one step', () => {
    const id = store().addSourceNode('minecraft:cobblestone', at)
    vi.advanceTimersByTime(2000)
    for (let x = 1; x <= 30; x++) {
      store().moveNode(id, { x, y: 0 })
      vi.advanceTimersByTime(16)
    }
    store().undo()
    expect(store().plan.nodes[0].position).toEqual(at)

    store().updateSettings({ rpm: 1 })
    vi.advanceTimersByTime(100)
    store().updateSettings({ rpm: 12 })
    vi.advanceTimersByTime(100)
    store().updateSettings({ rpm: 128 })
    vi.advanceTimersByTime(2000)
    store().updateSettings({ rpm: 64 })
    store().undo()
    expect(rpm()).toBe(128)
    store().undo()
    expect(rpm()).toBe(256)
  })

  it('takes a batch of changes as one step', () => {
    const source = store().addSourceNode('minecraft:cobblestone', at)
    vi.advanceTimersByTime(2000)
    store().batch(() => {
      const mill = store().addRecipeNode(
        'create:milling/cobblestone',
        'millstone',
        at,
      )
      store().updateRecipeNode(mill, {
        target: { item: 'minecraft:gravel', perMinute: 60 },
      })
      store().connect({
        source,
        target: mill,
        item: 'minecraft:cobblestone',
      })
    })
    expect(store().plan.edges).toHaveLength(1)
    store().undo()
    expect(store().plan.nodes.map((n) => n.id)).toEqual([source])
    expect(store().plan.edges).toEqual([])
  })

  it('keeps removing nodes and their edges together, and skips changes that change nothing', () => {
    const a = store().addSourceNode('minecraft:cobblestone', at)
    const b = store().addRecipeNode(
      'create:milling/cobblestone',
      'millstone',
      at,
    )
    store().connect({ source: a, target: b, item: 'minecraft:cobblestone' })
    vi.advanceTimersByTime(2000)
    const edge = store().plan.edges[0].id
    store().removeEdges([edge])
    store().removeNodes([a])
    store().removeEdges([edge])
    store().undo()
    expect(store().plan.nodes).toHaveLength(2)
    expect(store().plan.edges).toHaveLength(1)
  })

  it('keeps saved addon recipes out of the history', () => {
    store().updateSettings({ rpm: 32 })
    vi.advanceTimersByTime(2000)
    store().setAddons(undefined)
    store().undo()
    expect(rpm()).toBe(256)
  })

  it('starts over in another plan', () => {
    store().updateSettings({ rpm: 32 })
    store().newPlan()
    store().undo()
    expect(rpm()).toBe(256)
    expect(store().past).toEqual([])
  })
})
