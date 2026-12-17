import { create } from 'zustand'
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from 'zustand/middleware'
import type { MachineId } from '../core/machines'
import {
  emptyPlan,
  type AddonRecipes,
  type Plan,
  type PlanEdge,
  type PlanNode,
  type Position,
  type PowerNode,
  type PowerSourceId,
  type RecipeNode,
  type Settings,
  type SourceNode,
} from '../core/model/plan'
import { removeInvalidSources } from '../core/sources'

export interface SavedPlan {
  id: string
  name: string
  /** ms since epoch */
  updatedAt: number
  plan: Plan
}

interface PlanState {
  /** The open plan; also kept in `library` under `currentId`. */
  plan: Plan
  currentId: string
  library: Record<string, SavedPlan>
  /** Earlier states of the open plan, oldest first; not saved. */
  past: Plan[]
  /** States undone, the next one to redo last; not saved. */
  future: Plan[]
  undo(): void
  redo(): void
  /** Runs several changes that undo as one step. */
  batch(changes: () => void): void
  newPlan(): void
  openPlan(id: string): void
  renamePlan(id: string, name: string): void
  duplicatePlan(id: string): void
  deletePlan(id: string): void
  /** Adds a plan (from a file or share link) and opens it. */
  importPlan(name: string, plan: Plan): void
  /** Like importPlan, but an empty open plan makes way for the example. */
  openExample(name: string, plan: Plan): void
  addRecipeNode(
    recipeId: string,
    machineId: MachineId,
    position: Position,
  ): string
  addSourceNode(item: string, position: Position): string
  addPowerNode(source: PowerSourceId, position: Position): string
  updateRecipeNode(id: string, patch: Partial<RecipeNode>): void
  updateSourceNode(id: string, patch: Partial<SourceNode>): void
  updatePowerNode(id: string, patch: Partial<PowerNode>): void
  moveNode(id: string, position: Position): void
  removeNodes(ids: string[]): void
  connect(edge: Omit<PlanEdge, 'id'>): void
  updateEdge(id: string, patch: Partial<PlanEdge>): void
  removeEdges(ids: string[]): void
  updateSettings(patch: Partial<Settings>): void
  /** Replaces the plan's saved addon recipes (kept current by packs.ts). */
  setAddons(addons: AddonRecipes | undefined): void
}

// Storage can be unavailable (private mode, blocked site data); the app then works without autosave.
const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return localStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value)
    } catch {
      // ignore
    }
  },
  removeItem: (name) => {
    try {
      localStorage.removeItem(name)
    } catch {
      // ignore
    }
  },
}

const newId = () => crypto.randomUUID()

const DEFAULT_NAME = 'My plan'

function savedPlan(name: string, plan: Plan): SavedPlan {
  return { id: newId(), name, updatedAt: Date.now(), plan }
}

/** A name not yet used in the library: "Iron", "Iron (2)", … */
export function uniqueName(name: string, taken: string[]): string {
  if (!taken.includes(name)) return name
  for (let i = 2; ; i++)
    if (!taken.includes(`${name} (${i})`)) return `${name} (${i})`
}

type Persisted = Pick<PlanState, 'currentId' | 'library'>

/**
 * Version 1 stored a single plan; it becomes the first plan of the library.
 * Version 3 drops sources no farm or generator makes (core/sources.ts).
 */
export function migrate(persisted: unknown, version: number): Persisted {
  let state = persisted as Persisted
  if (version < 2) {
    const { plan } = (persisted ?? {}) as { plan?: Plan }
    const first = savedPlan(DEFAULT_NAME, plan ?? emptyPlan())
    state = { currentId: first.id, library: { [first.id]: first } }
  }
  if (version < 3) {
    const library = Object.fromEntries(
      Object.entries(state.library).map(([id, saved]) => [
        id,
        { ...saved, plan: removeInvalidSources(saved.plan).plan },
      ]),
    )
    state = { ...state, library }
  }
  return state
}

const initial = savedPlan(DEFAULT_NAME, emptyPlan())

/** Undo steps kept per open plan. */
export const MAX_UNDO = 100
/** Changes of the same kind closer together than this undo as one step (a drag, typing). */
export const MERGE_MS = 1000

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => {
      /** Shows `plan` and keeps it in the library. */
      const show = (plan: Plan) => {
        const { currentId, library } = get()
        const saved = { ...library[currentId], plan, updatedAt: Date.now() }
        return { plan, library: { ...library, [currentId]: saved } }
      }

      // what the last recorded change was, to merge the next one of the same kind into it
      let last: { kind: string; at: number } | undefined
      let batching = false
      /** Remembers the plan before a change, unless the change continues the last one. */
      const record = (kind: string | undefined) => {
        const now = Date.now()
        const merges =
          kind !== undefined && last?.kind === kind && now - last.at < MERGE_MS
        last = kind === undefined ? undefined : { kind, at: now }
        if (batching || merges) return
        set(({ plan, past }) => ({
          past: [...past, plan].slice(-MAX_UNDO),
          future: [],
        }))
      }

      /**
       * Changes the open plan. `kind` names what changes (e.g. one node's position) so a run of
       * such changes undoes at once; `undoable: false` for changes the app makes on its own.
       */
      const update = (
        fn: (plan: Plan) => Partial<Plan>,
        kind?: string,
        undoable = true,
      ) => {
        const patch = fn(get().plan)
        if (Object.keys(patch).length === 0) return
        if (undoable) record(kind)
        set(show({ ...get().plan, ...patch }))
      }

      const open = (saved: SavedPlan, library = get().library) => {
        last = undefined
        set({
          plan: saved.plan,
          currentId: saved.id,
          library: { ...library, [saved.id]: saved },
          past: [],
          future: [],
        })
      }
      const namesIn = (library: PlanState['library']) =>
        Object.values(library).map((p) => p.name)
      const names = () => namesIn(get().library)
      const addNode = (node: PlanNode) => {
        update((plan) => ({ nodes: [...plan.nodes, node] }))
        return node.id
      }
      const keys = (patch: object) => Object.keys(patch).sort().join()
      const patchNode = (id: string, patch: Partial<PlanNode>) =>
        update(
          (plan) => ({
            nodes: plan.nodes.map((n) =>
              n.id === id ? ({ ...n, ...patch } as PlanNode) : n,
            ),
          }),
          // a drag moves every selected node, so all moves are one kind
          'position' in patch ? 'move' : `node:${id}:${keys(patch)}`,
        )

      return {
        plan: initial.plan,
        currentId: initial.id,
        library: { [initial.id]: initial },
        past: [],
        future: [],
        undo: () => {
          const { plan, past, future } = get()
          const previous = past.at(-1)
          if (!previous) return
          last = undefined
          set({
            ...show(previous),
            past: past.slice(0, -1),
            future: [...future, plan],
          })
        },
        redo: () => {
          const { plan, past, future } = get()
          const next = future.at(-1)
          if (!next) return
          last = undefined
          set({
            ...show(next),
            past: [...past, plan],
            future: future.slice(0, -1),
          })
        },
        batch: (changes) => {
          if (batching) return changes()
          const before = get().plan
          record(undefined)
          batching = true
          try {
            changes()
          } finally {
            batching = false
            last = undefined
          }
          // nothing changed: drop the step again
          if (get().plan === before)
            set(({ past }) => ({ past: past.slice(0, -1) }))
        },
        newPlan: () =>
          open(savedPlan(uniqueName('New plan', names()), emptyPlan())),
        openPlan: (id) => {
          const saved = get().library[id]
          if (saved) open(saved)
        },
        renamePlan: (id, name) =>
          set(({ library }) => ({
            library: { ...library, [id]: { ...library[id], name } },
          })),
        duplicatePlan: (id) => {
          const source = get().library[id]
          if (source)
            open(
              savedPlan(
                uniqueName(`${source.name} copy`, names()),
                structuredClone(source.plan),
              ),
            )
        },
        deletePlan: (id) => {
          const { [id]: _removed, ...rest } = get().library
          const remaining = Object.values(rest).sort(
            (a, b) => b.updatedAt - a.updatedAt,
          )
          if (id !== get().currentId) return set({ library: rest })
          open(remaining[0] ?? savedPlan(DEFAULT_NAME, emptyPlan()), rest)
        },
        importPlan: (name, plan) =>
          open(savedPlan(uniqueName(name, names()), plan)),
        openExample: (name, example) => {
          const { plan, currentId, library } = get()
          const { [currentId]: _empty, ...rest } = library
          const kept = plan.nodes.length === 0 ? rest : library
          open(
            savedPlan(
              uniqueName(name, namesIn(kept)),
              structuredClone(example),
            ),
            kept,
          )
        },
        addRecipeNode: (recipeId, machineId, position) =>
          addNode({
            id: newId(),
            kind: 'recipe',
            recipeId,
            machineId,
            position,
          }),
        addSourceNode: (item, position) =>
          addNode({
            id: newId(),
            kind: 'source',
            item,
            perMinute: 60,
            position,
          }),
        addPowerNode: (source, position) =>
          addNode({ id: newId(), kind: 'power', source, position }),
        updateRecipeNode: patchNode,
        updateSourceNode: patchNode,
        updatePowerNode: patchNode,
        moveNode: (id, position) => patchNode(id, { position }),
        // React Flow deletes a selection's nodes and edges in separate calls: one kind
        removeNodes: (ids) =>
          update(
            (plan) =>
              plan.nodes.some((n) => ids.includes(n.id))
                ? {
                    nodes: plan.nodes.filter((n) => !ids.includes(n.id)),
                    edges: plan.edges.filter(
                      (e) => !ids.includes(e.source) && !ids.includes(e.target),
                    ),
                  }
                : {},
            'remove',
          ),
        connect: (edge) =>
          update((plan) =>
            plan.edges.some(
              (e) =>
                e.source === edge.source &&
                e.target === edge.target &&
                e.item === edge.item &&
                e.targetItem === edge.targetItem,
            )
              ? {}
              : { edges: [...plan.edges, { ...edge, id: newId() }] },
          ),
        updateEdge: (id, patch) =>
          update(
            (plan) => ({
              edges: plan.edges.map((e) =>
                e.id === id ? { ...e, ...patch } : e,
              ),
            }),
            `edge:${id}:${keys(patch)}`,
          ),
        removeEdges: (ids) =>
          update(
            (plan) =>
              plan.edges.some((e) => ids.includes(e.id))
                ? { edges: plan.edges.filter((e) => !ids.includes(e.id)) }
                : {},
            'remove',
          ),
        updateSettings: (patch) =>
          update(
            (plan) => ({ settings: { ...plan.settings, ...patch } }),
            `settings:${keys(patch)}`,
          ),
        // kept current from the loaded packs, not something to undo
        setAddons: (addons) => update(() => ({ addons }), undefined, false),
      }
    },
    {
      name: 'create-mod-modeler:plan',
      version: 3,
      storage: createJSONStorage(() => safeStorage),
      // the open plan is stored once, inside the library
      partialize: ({ currentId, library }): Persisted => ({
        currentId,
        library,
      }),
      migrate,
      merge: (persisted, current) => {
        const { currentId, library } = persisted as Persisted
        const open = library?.[currentId]
        return open
          ? { ...current, currentId, library, plan: open.plan }
          : current
      },
    },
  ),
)
