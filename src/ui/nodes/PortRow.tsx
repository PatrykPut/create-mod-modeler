import { Handle, Position } from '@xyflow/react'
import type { PortResult } from '../../core/solver/solve'
import type { TimeUnit } from '../../core/units'
import { formatPercent, formatRate } from '../format'
import { ItemIcon, ItemName } from '../ItemIcon'
import { useCatalog } from '../packs'
import { handleId } from './handles'
import { usePortAction } from './portAction'

export function PortRow({
  node,
  side,
  port,
  unit,
}: {
  node: string
  side: 'in' | 'out'
  port: PortResult
  unit: TimeUnit
}) {
  const openStep = usePortAction()
  const { name } = useCatalog().item(port.item)
  const action =
    side === 'in' ? `Find what makes ${name}` : `Find what uses ${name}`
  const problem =
    side === 'in' && port.shortage > 1e-6
      ? `Missing ${formatRate(port.shortage, unit, port.item)}`
      : side === 'out' && port.surplus > 1e-6
        ? `Surplus ${formatRate(port.surplus, unit, port.item)}`
        : undefined

  return (
    <div className={`port port-${side}`}>
      <Handle
        type={side === 'in' ? 'target' : 'source'}
        position={side === 'in' ? Position.Left : Position.Right}
        id={handleId(side, port.item)}
      />
      <button
        className="slot nodrag"
        aria-label={action}
        data-tip={action}
        onClick={() => openStep(node, side, port.item)}
      >
        <ItemIcon item={port.item} size={32} tip={null} />
      </button>
      <div className="port-text">
        <span className="port-name">
          <ItemName item={port.item} />
        </span>
        <span className="port-rate">
          {formatRate(port.perMinute, unit, port.item)}
        </span>
        {port.fuel && (
          <span
            className="port-note"
            data-tip="Fuel input; choose the fuel on the node"
          >
            fuel
          </span>
        )}
        {port.chance !== undefined && (
          <span
            className="port-note"
            data-tip="Chance output: the rate is the average over many operations"
          >
            {formatPercent(port.chance)} chance
          </span>
        )}
        {problem && (
          <span
            className={`port-problem ${side === 'in' ? 'is-shortage' : 'is-surplus'}`}
          >
            {problem}
          </span>
        )}
      </div>
    </div>
  )
}
