import type { ItemRate } from '../core/derive'
import { machineBlock, machineName } from '../core/names'
import { useAnalysis } from './analysis'
import { formatPercent, formatRate, formatStress } from './format'
import { ItemIcon, ItemName } from './ItemIcon'
import { usePlanStore } from './store'
import { Info } from './Tooltip'

function RateList({
  title,
  rates,
  tone,
}: {
  title: string
  rates: ItemRate[]
  tone?: string
}) {
  const unit = usePlanStore((s) => s.plan.settings.timeUnit)
  const nodes = usePlanStore((s) => s.plan.nodes)
  if (rates.length === 0) return null
  // what the plan is meant to make comes before by-products
  const wanted = new Set(
    nodes.flatMap((n) =>
      n.kind === 'recipe' && n.target ? n.target.item : [],
    ),
  )
  const ordered = [
    ...rates.filter((r) => wanted.has(r.item)),
    ...rates.filter((r) => !wanted.has(r.item)),
  ]
  return (
    <section className={`summary-section ${tone ?? ''}`}>
      <h2>{title}</h2>
      <ul>
        {ordered.map(({ item, perMinute }) => (
          <li key={item}>
            <ItemIcon item={item} size={28} tip={null} />
            <span className="summary-name">
              <ItemName item={item} />
            </span>
            <span className="summary-value">
              {formatRate(perMinute, unit, item)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function StressSection() {
  const { summary } = useAnalysis()
  const hasPower = usePlanStore((s) =>
    s.plan.nodes.some((n) => n.kind === 'power'),
  )
  const { stress, capacity } = summary
  const over = hasPower && stress > capacity + 1e-6
  return (
    <section className="summary-section summary-power">
      <h2>
        Stress{' '}
        <Info tip="Stress of every built machine, drill and pump at its RPM, against all power sources as one kinetic network" />
      </h2>
      <p className={`summary-stress ${over ? 'is-over' : ''}`}>
        {formatStress(stress)}
        {hasPower && (
          <span className="summary-capacity"> / {formatStress(capacity)}</span>
        )}
      </p>
      {hasPower && capacity > 0 && (
        <div
          className={`stress-bar ${over ? 'is-over' : ''}`}
          data-tip={`${formatPercent(stress / capacity)} of the capacity used`}
        >
          <div
            style={{ width: `${Math.min(100, (stress / capacity) * 100)}%` }}
          />
        </div>
      )}
      {over && (
        <p className="summary-warning">
          {formatStress(stress - capacity)} missing: the network overstresses.
        </p>
      )}
      {!hasPower && (
        <p className="summary-hint">
          Add power to the plan to see what can drive it.
        </p>
      )}
    </section>
  )
}

function Bottlenecks() {
  const { summary } = useAnalysis()
  if (summary.bottlenecks.length === 0) return null
  return (
    <section className="summary-section is-shortage">
      <h2>
        Bottlenecks{' '}
        <Info tip="Belts, chutes and pipes that carry more than one lane can; click the edge label to change it" />
      </h2>
      <ul>
        {summary.bottlenecks.map(({ edge, item, lanes }) => (
          <li key={edge}>
            <ItemIcon item={item} size={28} tip={null} />
            <span className="summary-name">
              <ItemName item={item} />
            </span>
            <span className="summary-value">needs {lanes} lanes</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Summary() {
  const { summary, ok } = useAnalysis()
  return (
    <aside className="summary">
      <div className="summary-lists">
        {!ok && <p className="summary-error">The plan could not be solved.</p>}
        <RateList
          title="Shortage"
          rates={summary.shortage}
          tone="is-shortage"
        />
        <Bottlenecks />
        <RateList title="You get" rates={summary.products} />
        <RateList title="Left over" rates={summary.surplus} tone="is-surplus" />
        <RateList title="You put in" rates={summary.inputs} />
        {summary.machines.length > 0 && (
          <section className="summary-section">
            <h2>
              You build{' '}
              <Info tip="Rounded up per step; idle machines still draw stress" />
            </h2>
            <ul>
              {summary.machines.map(({ machine, count }) => (
                <li key={machine}>
                  <ItemIcon item={machineBlock(machine)} size={28} tip={null} />
                  <span className="summary-name">{machineName(machine)}</span>
                  <span className="summary-value">{count}×</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <StressSection />
    </aside>
  )
}
