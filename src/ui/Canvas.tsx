import {
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type FinalConnectionState,
  type IsValidConnection,
  type NodeChange,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { targetPortOf, type PlanEdge, type Position } from '../core/model/plan'
import { isFluid } from '../core/units'
import { AddDialog, type AddChoice, type AddRequest } from './AddDialog'
import { handleId, itemOfHandle } from './nodes/handles'
import { useCatalog } from './packs'
import { PowerNodeView, type PowerFlowNode } from './nodes/PowerNodeView'
import { RecipeNodeView, type RecipeFlowNode } from './nodes/RecipeNodeView'
import { SourceNodeView, type SourceFlowNode } from './nodes/SourceNodeView'
import { PortActionContext, type PortAction } from './nodes/portAction'
import { freeSpot, NODE_HEIGHT, NODE_WIDTH, STEP_GAP } from './placement'
import { shortcutOf } from './shortcuts'
import { StartPanel } from './StartPanel'
import { usePlanStore } from './store'
import { TransportEdge, type TransportFlowEdge } from './TransportEdge'

type FlowNode = RecipeFlowNode | SourceFlowNode | PowerFlowNode

const nodeTypes = {
  recipe: RecipeNodeView,
  source: SourceNodeView,
  power: PowerNodeView,
}
const edgeTypes = { transport: TransportEdge }

// the overview map only helps once a plan no longer fits the screen
const MINIMAP_FROM = 8

interface DialogState {
  request: AddRequest
  position: Position
  /** Port the user dragged from; the new node gets wired to it. */
  from?: { node: string; side: 'in' | 'out'; item: string }
}

/** An edge carrying `item` into the input port `port` (a tag the item belongs to, or the item). */
function edgeBetween(
  source: string,
  target: string,
  item: string,
  port: string,
): Omit<PlanEdge, 'id'> {
  return { source, target, item, ...(port !== item && { targetItem: port }) }
}

export function Canvas() {
  const plan = usePlanStore((s) => s.plan)
  const store = usePlanStore.getState
  const catalog = useCatalog()
  const { screenToFlowPosition } = useReactFlow()
  const canvas = useRef<HTMLDivElement>(null)
  const [dialog, setDialog] = useState<DialogState>()

  // The plan is the source of truth; React Flow's own per-node state (measured size,
  // selection, dragging) is kept alongside and merged in.
  const [nodeState, setNodeState] = useState(
    new Map<string, Partial<FlowNode>>(),
  )
  const [selectedEdges, setSelectedEdges] = useState(new Set<string>())

  const nodes = useMemo(
    () =>
      plan.nodes.map(
        (node) =>
          ({
            ...nodeState.get(node.id),
            id: node.id,
            type: node.kind,
            position: node.position,
            data: { node },
          }) as FlowNode,
      ),
    [plan.nodes, nodeState],
  )

  const edges = useMemo<TransportFlowEdge[]>(
    () =>
      plan.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: handleId('out', edge.item),
        targetHandle: handleId('in', targetPortOf(edge)),
        type: 'transport',
        data: { edge },
        className: 'flow-edge',
        selected: selectedEdges.has(edge.id),
      })),
    [plan.edges, selectedEdges],
  )

  const onNodesChange = useCallback(
    (changes: NodeChange<FlowNode>[]) => {
      const next = applyNodeChanges(changes, nodes)
      setNodeState(
        new Map(
          next.map(({ id, measured, selected, dragging }) => [
            id,
            { measured, selected, dragging },
          ]),
        ),
      )
      const removed: string[] = []
      for (const change of changes) {
        if (change.type === 'position' && change.position)
          store().moveNode(change.id, change.position)
        if (change.type === 'remove') removed.push(change.id)
      }
      if (removed.length) store().removeNodes(removed)
    },
    [nodes, store],
  )

  const onEdgesChange = useCallback(
    (changes: EdgeChange<TransportFlowEdge>[]) => {
      const next = applyEdgeChanges(changes, edges)
      setSelectedEdges(new Set(next.filter((e) => e.selected).map((e) => e.id)))
      const removed = changes.flatMap((c) =>
        c.type === 'remove' ? [c.id] : [],
      )
      if (removed.length) store().removeEdges(removed)
    },
    [edges, store],
  )

  const isValidConnection: IsValidConnection = (c) => {
    const item = itemOfHandle(c.sourceHandle)
    const port = itemOfHandle(c.targetHandle)
    return (
      c.source !== c.target &&
      item !== undefined &&
      port !== undefined &&
      catalog.accepts(port, item)
    )
  }

  const onConnect = (c: Connection) =>
    store().connect(
      edgeBetween(
        c.source,
        c.target,
        itemOfHandle(c.sourceHandle)!,
        itemOfHandle(c.targetHandle)!,
      ),
    )

  // dropping a connection on empty canvas offers matching recipes
  const onConnectEnd = (
    event: MouseEvent | TouchEvent,
    state: FinalConnectionState,
  ) => {
    if (state.isValid || !state.fromHandle?.id || !state.fromNode) return
    const point = 'changedTouches' in event ? event.changedTouches[0] : event
    const item = itemOfHandle(state.fromHandle.id)!
    const side = state.fromHandle.type === 'source' ? 'out' : 'in'
    const drop = screenToFlowPosition({ x: point.clientX, y: point.clientY })
    setDialog({
      request:
        side === 'out'
          ? { kind: 'recipe', consumes: item }
          : { kind: 'recipe', produces: item },
      // put the new node's matching port side next to the drop point
      position: {
        x: side === 'out' ? drop.x + 20 : drop.x - NODE_WIDTH - 20,
        y: drop.y - 60,
      },
      from: { node: state.fromNode.id, side, item },
    })
  }

  /** The middle of the canvas, or below what is already there. */
  const centre = () => {
    const box = canvas.current!.getBoundingClientRect()
    const middle = screenToFlowPosition({
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    })
    return freeSpot(
      { x: middle.x - NODE_WIDTH / 2, y: middle.y - NODE_HEIGHT / 2 },
      store().plan.nodes.map((n) => n.position),
    )
  }

  // clicking an item slot offers the step before or after it
  const openStep = useCallback<PortAction>(
    (id, side, item) => {
      const { nodes } = store().plan
      const node = nodes.find((n) => n.id === id)
      if (!node) return
      const step = NODE_WIDTH + STEP_GAP
      setDialog({
        request:
          side === 'out'
            ? { kind: 'recipe', consumes: item }
            : { kind: 'recipe', produces: item },
        position: freeSpot(
          {
            x: node.position.x + (side === 'out' ? step : -step),
            y: node.position.y,
          },
          nodes.map((n) => n.position),
        ),
        from: { node: id, side, item },
      })
    },
    [store],
  )

  /** Selects a new node, so its settings are open. */
  const select = (id: string) =>
    setNodeState((state) => {
      const next = new Map(
        [...state].map(([key, value]) => [key, { ...value, selected: false }]),
      )
      return next.set(id, { selected: true })
    })

  // Ctrl+A selects every node and edge, to move or delete them together; Ctrl+Z undoes
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = dialog ? undefined : shortcutOf(event)
      if (!shortcut) return
      event.preventDefault()
      if (shortcut === 'undo') return store().undo()
      if (shortcut === 'redo') return store().redo()
      const { nodes, edges } = store().plan
      setNodeState(
        (state) =>
          new Map(
            nodes.map(({ id }) => [id, { ...state.get(id), selected: true }]),
          ),
      )
      setSelectedEdges(new Set(edges.map((e) => e.id)))
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [dialog, store])

  const choose = (choice: AddChoice) => {
    if (!dialog) return
    // the node, its target and its edge undo together
    store().batch(() => add(choice, dialog))
    setDialog(undefined)
  }

  const add = (choice: AddChoice, dialog: DialogState) => {
    const first = store().plan.nodes.length === 0
    const id =
      choice.kind === 'recipe'
        ? store().addRecipeNode(
            choice.option.recipe.id,
            choice.option.machine,
            dialog.position,
          )
        : store().addSourceNode(choice.item, dialog.position)
    // without a target nothing in a new plan would run and every number would be 0
    if (first && choice.kind === 'recipe') {
      const { item } = choice.option.recipe.outputs[0]
      store().updateRecipeNode(id, {
        target: { item, perMinute: isFluid(item) ? 60_000 : 60 },
      })
    }
    const { from } = dialog
    if (from) {
      // a source added to feed an input delivers whatever that needs
      if (choice.kind === 'source')
        store().updateSourceNode(id, { perMinute: null })
      if (from.side === 'out') {
        // the new recipe's input that takes the item, possibly a tag
        const port =
          choice.kind === 'recipe'
            ? choice.option.recipe.inputs.find((i) =>
                catalog.accepts(i.item, from.item),
              )?.item
            : choice.item
        store().connect(
          edgeBetween(from.node, id, from.item, port ?? from.item),
        )
      } else {
        // the new node's output that fits the port, possibly a member of a tag
        const item =
          choice.kind === 'recipe'
            ? choice.option.recipe.outputs.find((o) =>
                catalog.accepts(from.item, o.item),
              )?.item
            : choice.item
        store().connect(
          edgeBetween(id, from.node, item ?? from.item, from.item),
        )
      }
    }
    select(id)
  }

  return (
    <PortActionContext.Provider value={openStep}>
      <ReactFlow<FlowNode, TransportFlowEdge>
        ref={canvas}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        deleteKeyCode={['Backspace', 'Delete']}
        colorMode="dark"
        fitView
        fitViewOptions={{ maxZoom: 1, padding: 0.05 }}
        minZoom={0.2}
      >
        <Background
          id="fine"
          variant={BackgroundVariant.Lines}
          gap={32}
          className="grid-fine"
        />
        <Background
          id="coarse"
          variant={BackgroundVariant.Lines}
          gap={160}
          className="grid-coarse"
        />
        <Controls showInteractive={false} />
        {plan.nodes.length >= MINIMAP_FROM && <MiniMap pannable zoomable />}
        <Panel position="top-left" className="canvas-toolbar">
          <button
            className="button button-primary"
            onClick={() =>
              setDialog({ request: { kind: 'recipe' }, position: centre() })
            }
          >
            Add recipe
          </button>
          <button
            className="button"
            data-tip="A farm, block generator or pump"
            onClick={() =>
              setDialog({ request: { kind: 'source' }, position: centre() })
            }
          >
            Add source
          </button>
          <button
            className="button"
            data-tip="Water wheels, windmills or engines for the whole plan"
            onClick={() =>
              select(store().addPowerNode('water_wheel', centre()))
            }
          >
            Add power
          </button>
        </Panel>
        {plan.nodes.length > 0 && plan.edges.length === 0 && (
          <Panel position="bottom-center" className="canvas-hint">
            Click an item in a step to add what makes it or what uses it.
          </Panel>
        )}
      </ReactFlow>
      {plan.nodes.length === 0 && (
        <StartPanel
          onSearch={() =>
            setDialog({ request: { kind: 'recipe' }, position: centre() })
          }
        />
      )}
      {dialog && (
        <AddDialog
          request={dialog.request}
          onChoose={choose}
          onClose={() => setDialog(undefined)}
        />
      )}
    </PortActionContext.Provider>
  )
}
