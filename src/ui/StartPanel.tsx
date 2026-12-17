import { EXAMPLES } from '../core/examples'
import { ItemIcon } from './ItemIcon'
import { usePlanStore } from './store'

/** Fills the empty canvas: search for a product or open a finished plan. */
export function StartPanel({ onSearch }: { onSearch(): void }) {
  const openExample = usePlanStore((s) => s.openExample)
  return (
    <div className="start">
      <div className="start-inner">
        <h2>What do you want to make?</h2>
        <p>
          Pick a product, add the steps before it, and see how many machines and
          how much stress your Create factory needs.
        </p>
        <button className="start-search" onClick={onSearch}>
          Search for an item, like brass ingot
        </button>
        <h3>Or look at a finished plan</h3>
        <ul className="start-examples">
          {EXAMPLES.map(({ name, description, from, to, plan }) => (
            <li key={name}>
              <button onClick={() => openExample(name, plan)}>
                <span className="start-chain">
                  <span className="slot">
                    <ItemIcon item={from} size={40} tip={null} />
                  </span>
                  <span className="start-belt" />
                  <span className="slot">
                    <ItemIcon item={to} size={40} tip={null} />
                  </span>
                </span>
                <strong>{name}</strong>
                <span>{description}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
