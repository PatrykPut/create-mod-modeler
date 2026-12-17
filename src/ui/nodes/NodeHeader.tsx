import type { ReactNode } from 'react'
import type { MachineBlock } from '../../core/blocks'
import { ItemIcon, MACHINE_ICON_SIZE } from '../ItemIcon'
import { Info } from '../Tooltip'

/** What to build and how many of it: the one thing to read off every node. */
export function NodeHeader({
  block,
  name,
  note,
  sub,
  count,
  countTip,
}: {
  block: MachineBlock
  name: string
  /** Assumption behind the numbers, shown by the ⓘ. */
  note?: string
  sub?: ReactNode
  /** Left out where the modeler does not count machines, e.g. farms. */
  count?: number
  countTip?: string
}) {
  return (
    <header className="node-header">
      <ItemIcon item={block} size={MACHINE_ICON_SIZE} />
      <div className="node-heading">
        <span className="node-title">
          {name}
          {/* no break before the ⓘ, so it never gets a line of its own */}
          {note && (
            <>
              {'\u00a0'}
              <Info tip={note} />
            </>
          )}
        </span>
        {sub && <span className="node-sub">{sub}</span>}
      </div>
      {count !== undefined && (
        <strong className="node-count" data-tip={countTip}>
          {count}×
        </strong>
      )}
    </header>
  )
}
