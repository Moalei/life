import { useState } from 'react'
import { useStore } from '../store'
import type { DateStr, DayLog } from '../types'
import { Card, PageHeader, Progress, cx } from '../components/ui'
import { BarChart, LineChart } from '../components/charts'
import { addDays, addMonths, fmtLong, fmtShort, todayStr } from '../lib/date'
import { EnergyBars, Icon, MoodFace } from '../components/Icon'

export function Rating({ value, onChange, kind }: { value?: number; onChange: (n: number | undefined) => void; kind: 'mood' | 'energy' }) {
  return (
    <div className="row gap-s">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} className={cx('rate-btn', value === n && 'on')} aria-pressed={value === n} onClick={() => onChange(value === n ? undefined : n)} aria-label={`${kind} ${n} of 5`}>
          {kind === 'mood' ? <MoodFace level={n} /> : <EnergyBars level={n} />}
        </button>
      ))}
    </div>
  )
}

export function WaterTracker({ date }: { date: string }) {
  const goal = useStore((s) => s.settings.waterGoal)
  const log = useStore((s) => s.days[date])
  const setDay = useStore((s) => s.setDay)
  const n = log?.water ?? 0
  return (
    <div>
      <div className="row between small" style={{ marginBottom: 6 }}>
        <span className="row gap-s"><Icon name="drop" size={15} style={{ color: '#3f7cac' }} /> Water</span>
        <span className="muted">
          {n} / {goal} glasses
        </span>
      </div>
      <div className="row gap-s">
        <button className="btn btn-sm" onClick={() => setDay(date, { water: Math.max(0, n - 1) })} aria-label="Less water">
          −
        </button>
        <div className="grow">
          <Progress value={(n / goal) * 100} color="#3b82f6" height={10} />
        </div>
        <button className="btn btn-sm" onClick={() => setDay(date, { water: n + 1 })} aria-label="More water">
          +
        </button>
      </div>
    </div>
  )
}

/** What you wrote on this day a week, a month or a year ago (or more), when there is something */
function LookingBack({ date, onOpen }: { date: DateStr; onOpen: (d: DateStr) => void }) {
  const days = useStore((s) => s.days)
  const found: { d: DateStr; when: string; text: string }[] = []
  const look = (d: DateStr, when: string) => {
    const l = days[d]
    const text = l?.journal?.trim() || l?.gratitude?.trim() || l?.focus?.trim()
    if (text) found.push({ d, when, text })
  }
  look(addDays(date, -7), 'A week ago')
  look(addMonths(date, -1), 'A month ago')
  for (let y = 1; y <= 10; y++) look(addMonths(date, -12 * y), y === 1 ? 'A year ago' : `${y} years ago`)
  if (!found.length) return null
  return (
    <Card title="Looking back">
      <div className="list">
        {found.slice(0, 3).map(({ d, when, text }) => (
          <div key={d} className="list-item clickable" style={{ alignItems: 'flex-start' }} onClick={() => onOpen(d)}>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="small strong">
                {when} <span className="muted">· {fmtShort(d)}</span>
              </div>
              <div className="muted small clamp-2">{text}</div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}

export default function JournalPage() {
  const days = useStore((s) => s.days)
  const setDay = useStore((s) => s.setDay)
  const settings = useStore((s) => s.settings)
  const [date, setDate] = useState(todayStr())
  const log: DayLog = days[date] ?? {}
  const today = todayStr()

  const last14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13))
  const moodPts = last14.filter((d) => days[d]?.mood).map((d) => ({ label: fmtShort(d), value: days[d].mood! }))
  const sleepBars = last14.map((d) => ({ label: d.slice(8), value: days[d]?.sleep ?? 0 }))
  const entries = Object.entries(days)
    .filter(([, l]) => l.journal?.trim())
    .sort((a, b) => b[0].localeCompare(a[0]))

  return (
    <div>
      <PageHeader title="Journal" icon="journal" subtitle="Mood, sleep, water and a few lines about the day." />
      <div className="journal-grid">
        <Card
          title={fmtLong(date)}
          actions={
            <div className="row gap-s">
              <button className="btn btn-sm" onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
                <Icon name="chevL" size={16} />
              </button>
              <button className="btn btn-sm" onClick={() => setDate(today)} disabled={date === today}>
                Today
              </button>
              <button className="btn btn-sm" onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
                <Icon name="chevR" size={16} />
              </button>
            </div>
          }
        >
          <div className="stack" style={{ gap: 18 }}>
            <div className="auto-cols">
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Mood</div>
                <Rating value={log.mood} kind="mood" onChange={(mood) => setDay(date, { mood })} />
              </div>
              <div>
                <div className="field-label" style={{ marginBottom: 6 }}>Energy</div>
                <Rating value={log.energy} kind="energy" onChange={(energy) => setDay(date, { energy })} />
              </div>
            </div>
            <div className="auto-cols">
              <label className="field">
                <span className="field-label">Sleep (hours) · goal {settings.sleepGoal}</span>
                <input type="number" min={0} max={24} step={0.25} value={log.sleep ?? ''} onChange={(e) => setDay(date, { sleep: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
              <WaterTracker date={date} />
            </div>
            <label className="field">
              <span className="field-label">Focus for the day</span>
              <input value={log.focus ?? ''} onChange={(e) => setDay(date, { focus: e.target.value })} placeholder="The one thing that would make today a win" />
            </label>
            <label className="field">
              <span className="field-label">Grateful for</span>
              <input value={log.gratitude ?? ''} onChange={(e) => setDay(date, { gratitude: e.target.value })} placeholder="Three small things…" />
            </label>
            <label className="field">
              <span className="field-label">Journal</span>
              <textarea className="lined" rows={9} value={log.journal ?? ''} onChange={(e) => setDay(date, { journal: e.target.value })} placeholder="How was today? What did you learn? What’s on your mind?" />
            </label>
          </div>
        </Card>
        <div className="stack">
          <LookingBack date={date} onOpen={setDate} />
          <Card title="Mood, last 14 days">
            <LineChart points={moodPts} format={(n) => `${n} / 5`} />
          </Card>
          <Card title="Sleep, last 14 days">
            <BarChart data={sleepBars} height={100} format={(n) => `${n} h`} />
          </Card>
          <Card title="Past entries">
            {entries.length === 0 ? (
              <p className="muted small">Entries you write will show up here.</p>
            ) : (
              <div className="list" style={{ maxHeight: 320, overflowY: 'auto' }}>
                {entries.slice(0, 30).map(([d, l]) => (
                  <div key={d} className="list-item clickable" style={{ alignItems: 'flex-start' }} onClick={() => setDate(d)}>
                    <span className="muted">{l.mood ? <MoodFace level={l.mood} size={24} /> : <Icon name="note" size={22} />}</span>
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="small strong">{fmtShort(d)}</div>
                      <div className="muted small truncate">{l.journal}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
