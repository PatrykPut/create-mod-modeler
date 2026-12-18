import { ReactFlowProvider } from '@xyflow/react'
import { useEffect, useMemo, useState } from 'react'
import { analyze, DEFAULT_STACK_SIZE } from '../core/derive'
import { MAX_STACK_SIZE } from '../core/model/plan'
import type { TimeUnit } from '../core/units'
import { AnalysisContext } from './analysis'
import { Canvas } from './Canvas'
import { Dropdown } from './Dropdown'
import { NumberField } from './nodes/NumberField'
import { PackDialog } from './PackDialog'
import { useCatalog, usePackStore } from './packs'
import { PlanMenu } from './PlanMenu'
import { usePlanStore } from './store'
import { Summary } from './Summary'
import { TooltipLayer } from './Tooltip'

const UNITS: { value: TimeUnit; label: string }[] = [
  { value: 'second', label: 'per second' },
  { value: 'minute', label: 'per minute' },
  { value: 'hour', label: 'per hour' },
]

export function App() {
  const plan = usePlanStore((s) => s.plan)
  const currentId = usePlanStore((s) => s.currentId)
  const updateSettings = usePlanStore((s) => s.updateSettings)
  const catalog = useCatalog()
  const activePacks = usePackStore(
    (s) => s.packs.filter((p) => p.enabled).length,
  )
  const [packsOpen, setPacksOpen] = useState(false)
  const analysis = useMemo(() => analyze(plan, catalog), [plan, catalog])
  useEffect(() => {
    void usePackStore.getState().load()
  }, [])
  const { meta } = catalog.data

  return (
    <AnalysisContext.Provider value={analysis}>
      <div className="app">
        <header className="app-header">
          <h1 className="app-title">
            <img
              className="app-logo"
              src={import.meta.env.BASE_URL + 'favicon.svg'}
              alt=""
            />
            Create Mod Modeler
          </h1>
          <PlanMenu />
          <div className="app-tools">
            <button className="button" onClick={() => setPacksOpen(true)}>
              Addons{activePacks > 0 && ` (${activePacks})`}
            </button>
            <Dropdown label="Settings" className="is-right">
              <div className="settings">
                <label className="field">
                  <span>Show rates</span>
                  <select
                    value={plan.settings.timeUnit}
                    onChange={(e) =>
                      updateSettings({ timeUnit: e.target.value as TimeUnit })
                    }
                  >
                    {UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </label>
                <NumberField
                  label="Machine speed (RPM)"
                  value={plan.settings.rpm}
                  min={1}
                  max={256}
                  onChange={(rpm) =>
                    rpm !== undefined && updateSettings({ rpm })
                  }
                />
                <NumberField
                  label="Stack size"
                  value={plan.settings.stackSize}
                  placeholder={String(DEFAULT_STACK_SIZE)}
                  min={1}
                  max={MAX_STACK_SIZE}
                  step={1}
                  onChange={(stackSize) => updateSettings({ stackSize })}
                />
                <p>
                  Speed applies to every machine, belt and pump, stack size to
                  fans and crushing wheels. A step can set its own.
                </p>
              </div>
            </Dropdown>
          </div>
        </header>
        <div className="app-body">
          <main className="app-canvas">
            {/* a fresh canvas per plan, so it fits the view to the plan */}
            <ReactFlowProvider key={currentId}>
              <Canvas />
            </ReactFlowProvider>
          </main>
          {plan.nodes.length > 0 && <Summary />}
        </div>
        <footer className="app-footer">
          For Create {meta.create} on Minecraft {meta.minecraft}. Not affiliated
          with Mojang, Microsoft or the Create team. Textures © their owners.{' '}
          <a href="#about">About & FAQ</a>
        </footer>
        {packsOpen && <PackDialog onClose={() => setPacksOpen(false)} />}
        <TooltipLayer />
      </div>
    </AnalysisContext.Provider>
  )
}
