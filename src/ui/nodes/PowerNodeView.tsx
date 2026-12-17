import type { Node, NodeProps } from '@xyflow/react'
import type { PowerNode, PowerSourceId } from '../../core/model/plan'
import { DEFAULT_SAILS, POWER_SOURCES } from '../../core/power'
import { useAnalysis } from '../analysis'
import { formatStress } from '../format'
import { ItemIcon } from '../ItemIcon'
import { usePlanStore } from '../store'
import { NodeHeader } from './NodeHeader'
import { useSettingsOpen } from './selection'
import { NumberField } from './NumberField'

export type PowerFlowNode = Node<{ node: PowerNode }, 'power'>

export function PowerNodeView({
  data: { node },
  selected: isSelected,
}: NodeProps<PowerFlowNode>) {
  // settings stay folded while several nodes are selected
  const selected = useSettingsOpen(isSelected)
  const analysis = useAnalysis().power[node.id]
  const settings = usePlanStore((s) => s.plan.settings)
  const updateNode = usePlanStore((s) => s.updatePowerNode)
  if (!analysis) return null
  const source = POWER_SOURCES[node.source]
  const steam = node.source === 'steam_engine'
  const { boiler } = analysis

  return (
    <div className="node node-power">
      <NodeHeader
        block={source.block}
        name={source.name}
        note={source.note}
        sub={`Supplies ${formatStress(analysis.capacity)}`}
        count={analysis.count}
        countTip={
          node.count === undefined ? 'Enough for the whole plan' : undefined
        }
      />
      {steam && boiler && boiler.boilers > 0 && (
        <div className="node-chips">
          <span
            className="chip"
            data-tip="One boiler level per engine; level 18 at most"
          >
            {boiler.boilers > 1 && `${boiler.boilers}× `}Boiler level{' '}
            {boiler.level}
          </span>
          <span
            className="chip"
            data-tip={`Water pumps: 1 per boiler up to level 12, 2 from level 13. They use ${formatStress(analysis.stress)}.`}
          >
            <ItemIcon item="create:mechanical_pump" size={22} tip={null} />
            {analysis.pumps}× pump
          </span>
        </div>
      )}
      {!selected && source.usesSails && (
        <div className="node-chips">
          <span className="chip">{node.sails ?? DEFAULT_SAILS} sails each</span>
        </div>
      )}

      {selected && (
        <div className="node-details">
          <label className="field field-wide">
            <span>Power source</span>
            <select
              className="nodrag"
              value={node.source}
              onChange={(e) =>
                updateNode(node.id, { source: e.target.value as PowerSourceId })
              }
            >
              {Object.values(POWER_SOURCES).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label={steam ? 'Engines' : 'Count'}
            value={node.count}
            placeholder="auto"
            min={0}
            step={1}
            title="Leave empty to build enough for the remaining stress"
            onChange={(count) => updateNode(node.id, { count })}
          />
          {source.usesSails && (
            <NumberField
              label="Sails"
              value={node.sails}
              placeholder={String(DEFAULT_SAILS)}
              min={8}
              step={1}
              title="Sail blocks (sails, wool) on the windmill"
              onChange={(sails) => updateNode(node.id, { sails })}
            />
          )}
          {source.usesRpm && (
            <NumberField
              label={steam ? 'Pump RPM' : 'RPM'}
              value={node.rpm}
              placeholder={String(settings.rpm)}
              min={1}
              max={256}
              title={
                steam
                  ? 'Speed of the water pumps feeding the boiler'
                  : 'Speed set on the motor'
              }
              onChange={(rpm) => updateNode(node.id, { rpm })}
            />
          )}
        </div>
      )}
    </div>
  )
}
