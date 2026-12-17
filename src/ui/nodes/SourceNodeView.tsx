import type { Node, NodeProps } from '@xyflow/react'
import { DRILL, GENERATED_BLOCKS } from '../../core/machines'
import type { SourceNode } from '../../core/model/plan'
import { SOURCE_KINDS, sourceKind } from '../../core/sources'
import { fromPerMinute, toPerMinute } from '../../core/units'
import { useAnalysis } from '../analysis'
import {
  formatNumber,
  formatPercent,
  formatRate,
  formatStress,
} from '../format'
import { usePlanStore } from '../store'
import { NodeHeader } from './NodeHeader'
import { useSettingsOpen } from './selection'
import { NumberField } from './NumberField'
import { PortRow } from './PortRow'

export type SourceFlowNode = Node<{ node: SourceNode }, 'source'>

export function SourceNodeView({
  data: { node },
  selected: isSelected,
}: NodeProps<SourceFlowNode>) {
  // settings stay folded while several nodes are selected
  const selected = useSettingsOpen(isSelected)
  const analysis = useAnalysis().nodes[node.id]
  const settings = usePlanStore((s) => s.plan.settings)
  const updateNode = usePlanStore((s) => s.updateSourceNode)
  if (!analysis) return null
  const unit = settings.timeUnit
  const unlimited = node.perMinute === null
  const drillable = node.item in GENERATED_BLOCKS
  const drilled = drillable && node.drill !== false
  const kind = SOURCE_KINDS[sourceKind(node.item) ?? 'generator']
  const { exact, count, utilization } = analysis.machines
  const usage = `${formatNumber(exact)} needed${count > 0 ? `, ${formatPercent(utilization)} busy` : ''}`
  const overrides = [
    node.perMinute !== null &&
      `Up to ${formatRate(node.perMinute, unit, node.item)}`,
    drilled && node.rpm !== undefined && `${node.rpm} RPM`,
  ].filter((text) => typeof text === 'string')

  return (
    <div className="node node-source">
      <NodeHeader
        block={drilled ? DRILL.block : kind.block}
        name={drilled ? DRILL.name : kind.name}
        note={drilled ? DRILL.note : kind.note}
        sub={drilled ? formatStress(analysis.stress) : 'Source'}
        count={drilled ? count : undefined}
        countTip={usage}
      />
      <div className="node-ports">
        {analysis.solved.outputs.map((port) => (
          <PortRow
            key={port.item}
            node={node.id}
            side="out"
            port={port}
            unit={unit}
          />
        ))}
      </div>
      {!selected && overrides.length > 0 && (
        <div className="node-chips">
          {overrides.map((text) => (
            <span key={text} className="chip">
              {text}
            </span>
          ))}
        </div>
      )}
      {selected && (
        <div className="node-details">
          {count > 0 && <p className="node-usage">{usage}</p>}
          <label
            className="field field-check nodrag"
            data-tip="Delivers whatever the plan asks for"
          >
            <input
              type="checkbox"
              checked={unlimited}
              onChange={(e) =>
                updateNode(node.id, { perMinute: e.target.checked ? null : 60 })
              }
            />
            <span>Unlimited</span>
          </label>
          {drillable && (
            <label className="field field-check nodrag" data-tip={DRILL.note}>
              <input
                type="checkbox"
                checked={drilled}
                onChange={(e) =>
                  updateNode(node.id, { drill: e.target.checked })
                }
              />
              <span>Count drills</span>
            </label>
          )}
          {!unlimited && (
            <NumberField
              label={`Limit per ${unit}`}
              value={fromPerMinute(node.perMinute ?? 0, unit)}
              onChange={(value) =>
                value !== undefined &&
                updateNode(node.id, { perMinute: toPerMinute(value, unit) })
              }
            />
          )}
          {drilled && (
            <NumberField
              label="RPM"
              value={node.rpm}
              placeholder={String(settings.rpm)}
              min={1}
              max={256}
              title="Overrides the plan's RPM for the drills"
              onChange={(rpm) => updateNode(node.id, { rpm })}
            />
          )}
        </div>
      )}
    </div>
  )
}
