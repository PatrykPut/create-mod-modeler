import { useEffect, useRef, useState } from 'react'
import { summaryCsv } from '../core/export'
import { missingPacks } from '../core/model/addons'
import {
  decodeShare,
  encodeShare,
  parsePlanFile,
  PlanFileError,
  toPlanFile,
} from '../core/model/file'
import type { Plan } from '../core/model/plan'
import { useAnalysis } from './analysis'
import type { Catalog } from '../core/catalog'
import { Dropdown } from './Dropdown'
import { useCatalog, usePackStore } from './packs'
import { usePlanStore } from './store'

const SHARE_PREFIX = '#plan='
const NOTICE_MS = 4000

function download(fileName: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

const fileNameOf = (name: string) =>
  name.trim().replace(/[^\w.-]+/g, '_') || 'plan'

/** Mentions sources dropped on import (core/sources.ts). */
const removedNote = (removed: string[], catalog: Catalog) =>
  removed.length === 0
    ? ''
    : ` Removed sources no farm or generator makes: ${removed.map((item) => catalog.item(item).name).join(', ')}.`

/** Names addons the plan needs that are not loaded (core/model/addons.ts). */
function addonNote(plan: Plan) {
  const { catalog, loaded } = usePackStore.getState()
  // before the stored packs are loaded every addon would look missing
  const missing = loaded ? missingPacks(plan.addons, catalog) : []
  return missing.length === 0
    ? ''
    : ` Uses recipes saved in the plan from addons that are not loaded: ${missing.map((p) => `${p.name} ${p.version}`.trim()).join(', ')}.`
}

const messageOf = (error: unknown) =>
  error instanceof PlanFileError ? error.message : 'Something went wrong.'

/** Opens a plan from a share link in the address bar, then removes it from the URL. */
function useShareLinks(notify: (text: string) => void) {
  const importPlan = usePlanStore((s) => s.importPlan)
  useEffect(() => {
    const load = () => {
      if (!location.hash.startsWith(SHARE_PREFIX)) return
      const code = location.hash.slice(SHARE_PREFIX.length)
      history.replaceState(null, '', location.pathname + location.search)
      decodeShare(code)
        .then(({ name, plan, removed }) => {
          importPlan(name, plan)
          notify(
            `Opened the shared plan "${name}".${removedNote(removed, usePackStore.getState().catalog)}${addonNote(plan)}`,
          )
        })
        .catch((error) => notify(messageOf(error)))
    }
    load()
    window.addEventListener('hashchange', load)
    return () => window.removeEventListener('hashchange', load)
  }, [importPlan, notify])
}

export function PlanMenu() {
  const { plan, currentId, library } = usePlanStore()
  const store = usePlanStore.getState
  const analysis = useAnalysis()
  const catalog = useCatalog()
  const fileInput = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<string>()
  const [notify] = useState(() => (text: string) => {
    setNotice(text)
    setTimeout(() => setNotice(undefined), NOTICE_MS)
  })
  useShareLinks(notify)
  const current = library[currentId]
  const plans = Object.values(library).sort((a, b) =>
    a.name.localeCompare(b.name),
  )
  const run = async (action: () => void | Promise<void>) => {
    try {
      await action()
    } catch (error) {
      notify(messageOf(error))
    }
  }

  const exportJson = () =>
    download(
      `${fileNameOf(current.name)}.json`,
      JSON.stringify(toPlanFile(current.name, plan), null, 2),
      'application/json',
    )
  const exportCsv = () =>
    download(
      `${fileNameOf(current.name)}-summary.csv`,
      summaryCsv(analysis, catalog, plan.settings.timeUnit),
      'text/csv',
    )
  const copyLink = async () => {
    const code = await encodeShare(current.name, plan)
    const url = `${location.origin}${location.pathname}${SHARE_PREFIX}${code}`
    try {
      await navigator.clipboard.writeText(url)
      notify('Share link copied to the clipboard.')
    } catch {
      prompt('Copy the share link:', url)
    }
  }
  const importFile = async (file: File) => {
    const { name, plan: imported, removed } = parsePlanFile(await file.text())
    store().importPlan(name, imported)
    notify(
      `Imported "${name}".${removedNote(removed, catalog)}${addonNote(imported)}`,
    )
  }

  return (
    <div className="plan-menu">
      <input
        className="plan-name"
        aria-label="Plan name"
        value={current?.name ?? ''}
        onChange={(e) => store().renamePlan(currentId, e.target.value)}
      />
      <Dropdown label="Plans" closeOnAction>
        <div className="menu">
          <div className="menu-plans" role="group" aria-label="Open plan">
            {plans.map((p) => (
              <button
                key={p.id}
                aria-current={p.id === currentId || undefined}
                onClick={() => store().openPlan(p.id)}
              >
                {p.name || 'Unnamed plan'}
              </button>
            ))}
          </div>
          <button onClick={() => store().newPlan()}>New plan</button>
          <button onClick={() => run(() => store().duplicatePlan(currentId))}>
            Duplicate this plan
          </button>
          <button
            className="is-danger"
            onClick={() =>
              run(() => {
                if (confirm(`Delete the plan "${current.name}"?`))
                  store().deletePlan(currentId)
              })
            }
          >
            Delete this plan
          </button>
          <hr />
          <button onClick={() => run(() => fileInput.current?.click())}>
            Import plan file…
          </button>
          <button onClick={() => run(exportJson)}>Export plan file</button>
          <button onClick={() => run(exportCsv)}>Export summary as CSV</button>
        </div>
      </Dropdown>
      {plan.nodes.length > 0 && (
        <button
          className="button"
          data-tip="The link contains the whole plan"
          onClick={() => run(copyLink)}
        >
          Copy share link
        </button>
      )}
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) run(() => importFile(file))
        }}
      />
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
