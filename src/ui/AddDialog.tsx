import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { RecipeOption } from '../core/catalog'
import { recipeMachineBlock, recipeMachineName } from '../core/machines'
import { matchRank, searchRecipes } from '../core/search'
import { SOURCE_KINDS, SOURCES, sourceKind } from '../core/sources'
import { isFluid } from '../core/units'
import { useCatalog } from './packs'
import { ItemIcon } from './ItemIcon'

/** What the dialog offers: recipes (optionally producing/consuming an item) or a source. */
export type AddRequest =
  { kind: 'recipe'; produces?: string; consumes?: string } | { kind: 'source' }

export type AddChoice =
  { kind: 'recipe'; option: RecipeOption } | { kind: 'source'; item: string }

const MAX_RESULTS = 60

interface Section {
  title?: string
  choices: AddChoice[]
}

/** An item slot with its count in the corner, like in the inventory. */
function Stack({
  item,
  amount,
  chance,
}: {
  item: string
  amount: number
  chance?: number
}) {
  const { name } = useCatalog().item(item)
  const fluid = isFluid(item)
  return (
    <span className="stack">
      <span
        className="slot"
        data-tip={fluid ? `${amount} mB ${name}` : `${amount}× ${name}`}
      >
        <ItemIcon item={item} size={24} tip={null} />
        {amount > 1 && !fluid && <b>{amount}</b>}
      </span>
      {chance !== undefined && chance < 1 && (
        <small>{Math.round(chance * 1000) / 10}%</small>
      )}
    </span>
  )
}

function Row({
  icon,
  title,
  sub,
  onClick,
  children,
}: {
  icon: string
  title: string
  sub: string
  onClick(): void
  children?: ReactNode
}) {
  return (
    <li>
      <button className="result" onClick={onClick}>
        <ItemIcon item={icon} size={36} tip={null} />
        <span className="result-text">
          <strong>{title}</strong>
          <span>{sub}</span>
        </span>
        {children}
      </button>
    </li>
  )
}

function ChoiceRow({
  choice,
  onChoose,
}: {
  choice: AddChoice
  onChoose(choice: AddChoice): void
}) {
  const catalog = useCatalog()
  const choose = () => onChoose(choice)
  if (choice.kind === 'source') {
    const kind = SOURCE_KINDS[sourceKind(choice.item)!]
    return (
      <Row
        icon={kind.block}
        title={catalog.item(choice.item).name}
        sub={kind.name}
        onClick={choose}
      >
        <span className="result-recipe">
          <Stack item={choice.item} amount={1} />
        </span>
      </Row>
    )
  }
  const { recipe, machine } = choice.option
  // a sequenced assembly is named after its main result, not the failed ones
  const named = recipe.assembly ? recipe.outputs.slice(0, 1) : recipe.outputs
  const names = new Set(named.map((o) => catalog.item(o.item).name))
  return (
    <Row
      icon={recipeMachineBlock(machine, recipe)}
      title={[...names].join(', ')}
      sub={
        recipeMachineName(machine, recipe) +
        (recipe.fan?.catalyst ? ` behind ${recipe.fan.catalyst}` : '')
      }
      onClick={choose}
    >
      <span className="result-recipe">
        {recipe.inputs.map((i) => (
          <Stack key={i.item} {...i} />
        ))}
        <span className="result-arrow" aria-label="makes" />
        {recipe.outputs.map((o) => (
          <Stack key={o.item + o.chance + o.amount} {...o} />
        ))}
      </span>
    </Row>
  )
}

export function AddDialog({
  request,
  onChoose,
  onClose,
}: {
  request: AddRequest
  onChoose(choice: AddChoice): void
  onClose(): void
}) {
  const catalog = useCatalog()
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  const sections = useMemo<Section[]>(() => {
    const sources = (items: string[]): AddChoice[] =>
      items
        .filter((item) => sourceKind(item))
        .map((item) => ({ item, rank: matchRank(catalog, query, item) }))
        .filter(({ rank }) => rank !== undefined)
        .sort((a, b) => a.rank! - b.rank!)
        .map(({ item }) => ({ kind: 'source', item }))
    const recipes = (options: RecipeOption[]): AddChoice[] =>
      options.map((option) => ({ kind: 'recipe', option }))

    if (request.kind === 'source')
      return [{ choices: sources(SOURCES.map((s) => s.item)) }]
    const { produces, consumes } = request
    const pool = produces
      ? catalog.producers(produces)
      : consumes
        ? catalog.consumers(consumes)
        : catalog.options()
    const { makes, uses } = searchRecipes(catalog, pool, query)
    if (produces)
      return [
        // an input can also be fed by a farm, generator or pump
        {
          title: 'Farms and generators',
          choices: sources(catalog.members(produces)),
        },
        { title: 'Recipes', choices: recipes([...makes, ...uses]) },
      ]
    if (consumes || !query.trim())
      return [{ choices: recipes([...makes, ...uses]) }]
    return [
      { title: 'Makes it', choices: recipes(makes) },
      { title: 'Uses it', choices: recipes(uses) },
    ]
  }, [catalog, request, query])

  const shown = sections
    .filter((s) => s.choices.length > 0)
    .map((s) => ({ ...s, choices: s.choices.slice(0, MAX_RESULTS) }))
  const first = shown[0]?.choices[0]

  const heading =
    request.kind === 'source'
      ? 'Add a source'
      : request.produces
        ? `What makes ${catalog.item(request.produces).name}?`
        : request.consumes
          ? `What uses ${catalog.item(request.consumes).name}?`
          : 'What do you want to make?'

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-label="Add step"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <div className="dialog-head">
          <h2 className="dialog-title">{heading}</h2>
          <button className="button" onClick={onClose}>
            Close
          </button>
        </div>
        <input
          ref={input}
          className="dialog-search"
          placeholder={
            request.kind === 'recipe'
              ? 'Search recipes by item…'
              : 'Search sources…'
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && first && onChoose(first)}
        />
        <div className="dialog-results">
          {shown.map(({ title, choices }) => (
            <section key={title ?? ''}>
              {title && <h3>{title}</h3>}
              <ul>
                {choices.map((choice) => (
                  <ChoiceRow
                    key={
                      choice.kind === 'source'
                        ? choice.item
                        : choice.option.recipe.id + choice.option.machine
                    }
                    choice={choice}
                    onChoose={onChoose}
                  />
                ))}
              </ul>
            </section>
          ))}
          {shown.length === 0 && (
            <p className="dialog-empty">
              {query.trim()
                ? 'Nothing found. Check the spelling, or load the mod it comes from under Addons.'
                : 'Create has no recipe for this, so it stays an input of your plan.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
