import { ACCENTS, useStore } from '../store'
import type { ModuleId, WidgetId } from '../types'
import { Card, Field, PageHeader, Segmented, Swatches, TagInput } from '../components/ui'
import { CategoriesEditor } from '../components/Categories'
import { NAV } from '../lib/nav'
import { sendTestNotification } from '../lib/notify'
import { REMIND_OPTIONS } from '../lib/reminders'
import { Icon } from '../components/Icon'
import { DataCard, DesktopCard } from '../components/DataSettings'
import { isComputerApp, isDesktop, isMac, isMobileApp, openExternal } from '../lib/platform'
import { showShortcuts } from '../components/Shortcuts'
import { CURRENCIES, currencyName, regionDefaults } from '../lib/locale'
import { fmtLong, fmtTime, todayStr } from '../lib/date'
import { useMoney } from '../lib/hooks'

export const WIDGET_LABELS: Record<WidgetId, string> = {
  focus: 'Focus of the day',
  schedule: 'Today’s schedule',
  reminders: 'Reminders',
  tasks: 'Tasks',
  habits: 'Habits',
  health: 'Health check-in',
  meals: 'Meals',
  workout: 'Workout',
  money: 'Money snapshot',
  goals: 'Goals',
  upcoming: 'Coming up',
  quicknote: 'Quick note',
}

export default function SettingsPage() {
  const settings = useStore((s) => s.settings)
  const patch = useStore((s) => s.patchSettings)
  const setUnits = useStore((s) => s.setUnits)
  const money = useMoney()

  const moveWidget = (i: number, d: number) => {
    const w = [...settings.widgets]
    const j = i + d
    if (j < 0 || j >= w.length) return
    ;[w[i], w[j]] = [w[j], w[i]]
    patch({ widgets: w })
  }

  return (
    <div style={{ maxWidth: 860 }}>
      <PageHeader title="Settings" icon="sliders" subtitle="Look, region, modules and your data" />
      <div className="stack" style={{ gap: 18 }}>
        <Card title="Profile & appearance">
          <div className="form">
            <div className="form-row">
              <Field label="Your name">
                <input value={settings.name} onChange={(e) => patch({ name: e.target.value })} placeholder="First name is fine" />
              </Field>
              <Field label="Theme">
                <Segmented options={[{ id: 'system', label: 'System' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} value={settings.theme} onChange={(theme) => patch({ theme })} />
              </Field>
            </div>
            <Field label="Paper" hint="The tint of the background and cards">
              <div className="row gap wrap">
                {(
                  [
                    ['cream', '#f1eadc', 'Cream'],
                    ['sage', '#e5ebda', 'Sage'],
                    ['blush', '#f2e3df', 'Blush'],
                    ['mist', '#e2e8ee', 'Mist'],
                  ] as const
                ).map(([id, color, label]) => (
                  <button key={id} type="button" className={`paper-swatch${settings.paper === id ? ' on' : ''}`} onClick={() => patch({ paper: id })} aria-pressed={settings.paper === id}>
                    <span style={{ background: color }} />
                    {label}
                  </button>
                ))}
              </div>
            </Field>
            <Field label="Accent color">
              <div className="row gap">
                <Swatches value={settings.accent} onChange={(accent) => patch({ accent })} colors={ACCENTS} />
                <input type="color" value={settings.accent} onChange={(e) => patch({ accent: e.target.value })} style={{ width: 44 }} aria-label="Custom color" />
              </div>
            </Field>
          </div>
        </Card>

        <Card
          title="Region & units"
          actions={
            <button
              className="btn btn-sm btn-ghost"
              title="Use the currency, week and units that fit this device's region"
              onClick={() => {
                const d = regionDefaults()
                patch({ currency: d.currency, weekStart: d.weekStart, clock: d.clock })
                setUnits({ weightUnit: d.weightUnit, distanceUnit: d.distanceUnit })
              }}
            >
              Match this device
            </button>
          }
        >
          <div className="form">
            <div className="form-row">
              <Field label="Currency">
                <select value={settings.currency} onChange={(e) => patch({ currency: e.target.value })}>
                  {[...new Set([settings.currency, ...CURRENCIES])].map((c) => (
                    <option key={c} value={c}>
                      {c} · {currencyName(c)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Week starts on">
                <select value={settings.weekStart} onChange={(e) => patch({ weekStart: Number(e.target.value) as 0 | 1 | 6 })}>
                  <option value={0}>Sunday</option>
                  <option value={1}>Monday</option>
                  <option value={6}>Saturday</option>
                </select>
              </Field>
              <Field label="Clock">
                <select value={settings.clock} onChange={(e) => patch({ clock: e.target.value as 'auto' | '12' | '24' })}>
                  <option value="auto">Same as this device</option>
                  <option value="12">12-hour</option>
                  <option value="24">24-hour</option>
                </select>
              </Field>
            </div>
            <div className="form-row">
              <Field label="Weight">
                <select value={settings.weightUnit} onChange={(e) => setUnits({ weightUnit: e.target.value as 'kg' | 'lb' })}>
                  <option value="kg">Kilograms (kg)</option>
                  <option value="lb">Pounds (lb)</option>
                </select>
              </Field>
              <Field label="Distance">
                <select value={settings.distanceUnit} onChange={(e) => setUnits({ distanceUnit: e.target.value as 'km' | 'mi' })}>
                  <option value="km">Kilometers (km)</option>
                  <option value="mi">Miles (mi)</option>
                </select>
              </Field>
              <Field label="Looks like">
                <div className="muted small" style={{ paddingTop: 9 }}>
                  {fmtLong(todayStr())} · {fmtTime('17:30')} · {money(1234.5)}
                </div>
              </Field>
            </div>
            <p className="muted small">Dates and numbers follow this device’s language. Changing a unit converts the weights and distances you have already logged (you can undo it).</p>
          </div>
        </Card>

        <Card title="Daily targets">
          <div className="form">
            <div className="form-row">
              <Field label="Calories">
                <input type="number" min={0} value={settings.calorieGoal} onChange={(e) => patch({ calorieGoal: Number(e.target.value) })} />
              </Field>
              <Field label="Water (glasses)">
                <input type="number" min={1} value={settings.waterGoal} onChange={(e) => patch({ waterGoal: Number(e.target.value) || 1 })} />
              </Field>
              <Field label="Sleep (hours)">
                <input type="number" min={1} max={14} step={0.5} value={settings.sleepGoal} onChange={(e) => patch({ sleepGoal: Number(e.target.value) || 8 })} />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Categories">
          <CategoriesEditor />
        </Card>

        <Card title="Your lists" actions={<span className="muted small">Type a name and press Enter</span>}>
          <div className="form">
            <Field label="Meal slots" hint="The meals you plan each day">
              <TagInput value={settings.mealSlots} onChange={(v) => v.length && patch({ mealSlots: v })} placeholder="Add a meal…" />
            </Field>
            <Field label="Goal areas" hint="The parts of life your goals belong to">
              <TagInput value={settings.goalAreas} onChange={(v) => v.length && patch({ goalAreas: v })} placeholder="Add an area…" />
            </Field>
            <Field label="Workout types" hint="The kinds of workout you log">
              <TagInput value={settings.workoutKinds} onChange={(v) => v.length && patch({ workoutKinds: v })} placeholder="Add a type…" />
            </Field>
            <p className="muted small">Spending and income categories live in Money → Budget → Limits &amp; categories.</p>
          </div>
        </Card>

        <Card title="Notifications & reminders">
          <div className="form">
            <p className="muted small">
              {isComputerApp
                ? `Life checks every few seconds while it’s running, including from the ${isMac ? 'menu bar' : 'tray'} when the window is closed. Anything that came due while Life wasn’t running shows up when you start it (up to 24 hours back).`
                : 'Life checks every few seconds while it’s open (or installed as an app) and notifies you in-app. Anything that came due while it was closed shows up when you return (up to 24 hours back).'}
            </p>
            <label className="row gap-s">
              <input type="checkbox" checked={settings.notify.enabled} onChange={(e) => patch({ notify: { ...settings.notify, enabled: e.target.checked } })} /> Enable notifications
            </label>
            <div className="row gap wrap" style={{ opacity: settings.notify.enabled ? 1 : 0.5 }}>
              <label className="row gap-s">
                <input type="checkbox" disabled={!settings.notify.enabled} checked={settings.notify.toasts} onChange={(e) => patch({ notify: { ...settings.notify, toasts: e.target.checked } })} /> Pop-up alerts
              </label>
              <label className="row gap-s">
                <input type="checkbox" disabled={!settings.notify.enabled} checked={settings.notify.sound} onChange={(e) => patch({ notify: { ...settings.notify, sound: e.target.checked } })} /> Play a sound
              </label>
              {isDesktop && (
                <label className="row gap-s" title="Shown by your operating system when Life’s window isn’t in front">
                  <input type="checkbox" disabled={!settings.notify.enabled} checked={settings.notify.system !== false} onChange={(e) => patch({ notify: { ...settings.notify, system: e.target.checked } })} /> System notifications when Life is in the background
                </label>
              )}
            </div>
            <div className="form-row">
              <Field label="Default reminder for new events">
                <select value={settings.notify.defaultEventRemind ?? ''} onChange={(e) => patch({ notify: { ...settings.notify, defaultEventRemind: e.target.value === '' ? undefined : Number(e.target.value) } })}>
                  <option value="">None</option>
                  {REMIND_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Bills & paychecks">
                <select value={settings.notify.billDays} onChange={(e) => patch({ notify: { ...settings.notify, billDays: Number(e.target.value) } })}>
                  <option value={0}>Don’t remind me</option>
                  <option value={1}>1 day before</option>
                  <option value={2}>2 days before</option>
                  <option value={3}>3 days before</option>
                  <option value={7}>1 week before</option>
                </select>
              </Field>
            </div>
            <div>
              <button className="btn" onClick={sendTestNotification}>
                <Icon name="bell" size={15} /> Send a test notification
              </button>
            </div>
          </div>
        </Card>

        <Card title="Modules" actions={<span className="muted small">Hide what you don’t use</span>}>
          <div className="grid-3">
            {NAV.filter((n) => n.id !== 'home').map((n) => (
              <label key={n.id} className="row gap-s toggle-row">
                <input type="checkbox" checked={settings.modules[n.id as ModuleId]} onChange={(e) => patch({ modules: { ...settings.modules, [n.id]: e.target.checked } })} />
                <span className="row gap-s">
                  <span style={{ color: n.color, display: 'inline-grid' }}>
                    <Icon name={n.icon} size={17} />
                  </span>
                  {n.label}
                </span>
              </label>
            ))}
          </div>
        </Card>

        <Card title="Dashboard layout" actions={<span className="muted small">Show, hide, reorder and resize</span>}>
          <div className="list">
            {settings.widgets.map((w, i) => (
              <div key={w.id} className="list-item">
                <input type="checkbox" checked={w.visible} onChange={(e) => patch({ widgets: settings.widgets.map((x) => (x.id === w.id ? { ...x, visible: e.target.checked } : x)) })} aria-label={`Show ${WIDGET_LABELS[w.id]}`} />
                <span className="grow">{WIDGET_LABELS[w.id]}</span>
                <label className="row gap-s small muted">
                  <input type="checkbox" checked={!!w.wide} onChange={(e) => patch({ widgets: settings.widgets.map((x) => (x.id === w.id ? { ...x, wide: e.target.checked } : x)) })} /> Wide
                </label>
                <button className="icon-btn" onClick={() => moveWidget(i, -1)} aria-label="Move up">↑</button>
                <button className="icon-btn" onClick={() => moveWidget(i, 1)} aria-label="Move down">↓</button>
              </div>
            ))}
          </div>
        </Card>

        {isComputerApp && <DesktopCard />}

        <DataCard />

        <Card title="About Life">
          <p className="small">
            <strong>Life {__APP_VERSION__}</strong>. A private planner that keeps everything you enter on this device: no
            account, no tracking, no network calls.
          </p>
          <p className="muted small">
            Free and open source (MIT license).{' '}
            <a href="https://github.com/Moalei/life" onClick={(e) => { e.preventDefault(); openExternal('https://github.com/Moalei/life') }}>
              Source, releases and bug reports on GitHub
            </a>
            .
          </p>
          {!isMobileApp && (
            <div className="row gap-s">
              <button className="btn btn-sm" onClick={showShortcuts}>
                Keyboard shortcuts
              </button>
              <span className="muted small">or press ? anywhere</span>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
