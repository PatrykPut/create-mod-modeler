import type { Node, NodeProps } from '@xyflow/react'
import { Fragment } from 'react'
import { burnerFuels, FUELS } from '../../core/fuels'
import type { Assembly } from '../../data/types'
import {
  assemblyMachines,
  MACHINES,
  recipeMachineBlock,
  recipeMachineName,
} from '../../core/machines'
import { DEFAULT_STACK_SIZE } from '../../core/derive'
import { snapshotPack } from '../../core/model/addons'
import type { MachineId } from '../../core/machines'
import { MAX_STACK_SIZE, type RecipeNode } from '../../core/model/plan'
import { fuelOf } from '../../core/model/ports'
import { fromPerMinute, toPerMinute } from '../../core/units'
import { useAnalysis } from '../analysis'
import { ItemIcon } from '../ItemIcon'
import {
  formatNumber,
  formatPercent,
  formatRate,
  formatStress,
} from '../format'
import { useCatalog, usePackStore } from '../packs'
import { usePlanStore } from '../store'
import { NodeHeader } from './NodeHeader'
import { useSettingsOpen } from './selection'
import { NumberField } from './NumberField'
import { PortRow } from './PortRow'

export type RecipeFlowNode = Node<{ node: RecipeNode }, 'recipe'>

export function RecipeNodeView({
  data: { node },
  selected: isSelected,
}: NodeProps<RecipeFlowNode>) {
  // settings stay folded while several nodes are selected
  const selected = useSettingsOpen(isSelected)
  const analysis = useAnalysis().nodes[node.id]
  const settings = usePlanStore((s) => s.plan.settings)
  const updateNode = usePlanStore((s) => s.updateRecipeNode)
  const catalog = useCatalog()
  const saved = snapshotPack(
    usePlanStore((s) => s.plan.addons),
    usePackStore((s) => s.catalog),
    node.recipeId,
  )
  const packLoaded = usePackStore((s) =>
    s.packs.some((p) => p.enabled && p.id === saved?.id),
  )
  const recipe = catalog.recipe(node.recipeId)
  const machine = MACHINES[node.machineId]
  if (!recipe || !analysis)
    return (
      <div className="node node-recipe">
        <p className="node-warning">
          Unknown recipe {node.recipeId}. Load the addon it comes from under
          Addons.
        </p>
      </div>
    )

  const unit = settings.timeUnit
  const machineOptions = catalog.machinesFor(recipe)
  const outputs = analysis.solved.outputs
  // fuel leftovers such as empty buckets cannot be a target
  const targetable = outputs.filter((o) =>
    recipe.outputs.some((r) => r.item === o.item),
  )
  const target = node.target
  const burning = fuelOf(node, catalog)
  const fuels = burning?.burner ? burnerFuels(recipe.heat!) : FUELS
  const { exact, count, utilization } = analysis.machines
  const usage = `${formatNumber(exact)} needed${count > 0 ? `, ${formatPercent(utilization)} busy` : ''}`

  // what was set by hand stays visible while the fields are folded away
  const overrides = [
    target &&
      `Makes ${formatRate(target.perMinute, unit, target.item)}${targetable.length > 1 ? ` ${catalog.item(target.item).name}` : ''}`,
    node.rpm !== undefined && `${node.rpm} RPM`,
    node.stackSize !== undefined && `Stacks of ${node.stackSize}`,
    node.parallelStacks !== undefined &&
      `${node.parallelStacks} stacks in the air`,
  ].filter((text) => typeof text === 'string')
  const { catalyst } = recipe.fan ?? {}

  return (
    <div className="node node-recipe">
      <NodeHeader
        block={recipeMachineBlock(node.machineId, recipe)}
        name={recipeMachineName(node.machineId, recipe)}
        note={machine.note}
        sub={analysis.stress > 0 && formatStress(analysis.stress)}
        count={count}
        countTip={usage}
      />
      {saved && (
        <p
          className="node-warning"
          data-tip="Load the addon under Addons to use its current recipes"
        >
          {packLoaded
            ? `${saved.name} no longer has this recipe`
            : `${saved.name}${saved.version && ` ${saved.version}`} is not loaded`}
          ; using the copy saved in this plan.
        </p>
      )}
      {analysis.warning && <p className="node-warning">{analysis.warning}</p>}

      <div className="node-ports">
        <div>
          {analysis.solved.inputs.map((port) => (
            <PortRow
              key={port.item}
              node={node.id}
              side="in"
              port={port}
              unit={unit}
            />
          ))}
        </div>
        <div>
          {outputs.map((port) => (
            <PortRow
              key={port.item}
              node={node.id}
              side="out"
              port={port}
              unit={unit}
            />
          ))}
        </div>
      </div>

      {recipe.assembly && (
        <AssemblySteps
          assembly={recipe.assembly}
          machines={assemblyMachines(recipe)}
          lines={count}
        />
      )}

      {(catalyst || recipe.heat || (!selected && overrides.length > 0)) && (
        <div className="node-chips">
          {catalyst && (
            <span
              className="chip"
              data-tip="Catalyst: what the air current has to pass through"
            >
              Blow through {catalyst}
            </span>
          )}
          {recipe.heat && (
            <span
              className={`chip is-${recipe.heat}`}
              data-tip={`Needs a ${recipe.heat} Blaze Burner under each basin; burners burn fuel all the time, even while the machine idles`}
            >
              <ItemIcon item="create:blaze_burner" size={22} tip={null} />
              {analysis.burners ? `${analysis.burners}× ` : ''}
              {recipe.heat === 'superheated' ? 'superheated' : 'heated'}
            </span>
          )}
          {!selected &&
            overrides.map((text) => (
              <span key={text} className="chip">
                {text}
              </span>
            ))}
        </div>
      )}

      {selected && (
        <div className="node-details">
          {count > 0 && <p className="node-usage">{usage}</p>}
          {machineOptions.length > 1 && (
            <label className="field field-wide">
              <span>Machine</span>
              <select
                className="nodrag"
                value={node.machineId}
                onChange={(e) =>
                  updateNode(node.id, {
                    machineId: e.target.value as RecipeNode['machineId'],
                  })
                }
              >
                {machineOptions.map((id) => (
                  <option key={id} value={id}>
                    {recipeMachineName(id, recipe)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <NumberField
            label={`Make per ${unit}`}
            value={target ? fromPerMinute(target.perMinute, unit) : undefined}
            placeholder="auto"
            title="Fix this node's output rate; everything else adapts"
            onChange={(value) =>
              updateNode(node.id, {
                target:
                  value === undefined
                    ? undefined
                    : {
                        item: target?.item ?? targetable[0].item,
                        perMinute: toPerMinute(value, unit),
                      },
              })
            }
          />
          {target && targetable.length > 1 && (
            <label className="field">
              <span>of</span>
              <select
                className="nodrag"
                value={target.item}
                onChange={(e) =>
                  updateNode(node.id, {
                    target: { ...target, item: e.target.value },
                  })
                }
              >
                {targetable.map((o) => (
                  <option key={o.item} value={o.item}>
                    {catalog.item(o.item).name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {machine.usesRpm && (
            <NumberField
              label="RPM"
              value={node.rpm}
              placeholder={String(settings.rpm)}
              min={1}
              max={256}
              title="Overrides the plan's RPM for this node"
              onChange={(rpm) => updateNode(node.id, { rpm })}
            />
          )}
          {machine.usesStackSize && (
            <NumberField
              label="Stack size"
              value={node.stackSize}
              placeholder={String(settings.stackSize ?? DEFAULT_STACK_SIZE)}
              min={1}
              max={MAX_STACK_SIZE}
              step={1}
              title="Items per stack fed into the machine; overrides the plan's stack size"
              onChange={(stackSize) => updateNode(node.id, { stackSize })}
            />
          )}
          {machine.usesParallelStacks && (
            <NumberField
              label="Stacks in the air"
              value={node.parallelStacks}
              placeholder="1"
              min={1}
              step={1}
              title="Stacks inside the air current at the same time"
              onChange={(parallelStacks) =>
                updateNode(node.id, { parallelStacks })
              }
            />
          )}
          {burning && (
            <label
              className="field"
              data-tip="What the burners or the furnace burn"
            >
              <span>Fuel</span>
              <select
                className="nodrag"
                value={burning.fuel.item}
                onChange={(e) => updateNode(node.id, { fuel: e.target.value })}
              >
                {fuels.map((f) => (
                  <option key={f.item} value={f.item}>
                    {catalog.item(f.item).name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  )
}

/** The machines of one assembly line in order, with what each one adds to the item. */
function AssemblySteps({
  assembly,
  machines,
  lines,
}: {
  assembly: Assembly
  machines: MachineId[]
  lines: number
}) {
  const catalog = useCatalog()
  const { loops, transitional, steps } = assembly
  return (
    <div className="node-chips node-steps" aria-label="Assembly steps">
      {steps.map((step, i) => {
        const name = MACHINES[machines[i]].name
        const adds = step.inputs
          .map((input) => catalog.item(input.item).name)
          .concat(step.tool ? [`holding ${catalog.item(step.tool).name}`] : [])
        return (
          <Fragment key={i}>
            {i > 0 && <span className="result-arrow" aria-label="then" />}
            <span
              className="chip"
              data-tip={`Step ${i + 1}: ${name}${adds.length ? ` (${adds.join(', ')})` : ''}${lines > 1 ? `, one in each of the ${lines} lines` : ''}`}
            >
              <ItemIcon
                item={MACHINES[machines[i]].block}
                size={22}
                tip={null}
              />
              {[...step.inputs.map((input) => input.item), step.tool]
                .filter((item) => item !== undefined)
                .map((item) => (
                  <ItemIcon key={item} item={item} size={22} tip={null} />
                ))}
            </span>
          </Fragment>
        )
      })}
      <span
        className="chip"
        data-tip={`The item travels as ${catalog.item(transitional).name} and passes the line ${loops === 1 ? 'once' : `${loops} times`}`}
      >
        <ItemIcon item={transitional} size={22} tip={null} />
        {loops === 1 ? 'once' : `${loops}×`}
      </span>
    </div>
  )
}
