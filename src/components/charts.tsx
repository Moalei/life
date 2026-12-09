import { useState } from 'react'

interface Bar {
  label: string
  value: number
  color?: string
}

export function BarChart({ data, height = 160, format = (n: number) => String(Math.round(n * 10) / 10), color = 'var(--mod)' }: { data: Bar[]; height?: number; format?: (n: number) => string; color?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  const w = 100 / Math.max(1, data.length)
  return (
    <div className="chart" style={{ height: height + 22 }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ height, width: '100%' }}>
        <g className="chart-grid">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2="100" y1={height * f} y2={height * f} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 8)
          return (
            <rect
              key={i}
              x={i * w + w * 0.15}
              y={height - h}
              width={w * 0.7}
              height={Math.max(h, d.value > 0 ? 1 : 0)}
              rx={1}
              fill={d.color ?? color}
              opacity={hover === null || hover === i ? 1 : 0.45}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          )
        })}
      </svg>
      <div className="chart-labels">
        {data.map((d, i) => (
          <span key={i} style={{ width: `${w}%` }}>
            {d.label}
          </span>
        ))}
      </div>
      {hover !== null && (
        <div className="chart-tip">
          {data[hover].label}: <strong>{format(data[hover].value)}</strong>
        </div>
      )}
    </div>
  )
}

export function LineChart({ points, height = 140, format = (n: number) => String(Math.round(n * 10) / 10), color = 'var(--mod)' }: { points: { label: string; value: number }[]; height?: number; format?: (n: number) => string; color?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length < 2) return <p className="muted small">Add at least two entries to see a trend.</p>
  const vals = points.map((p) => p.value)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const pad = (max - min || 1) * 0.15
  const lo = min - pad
  const hi = max + pad
  const x = (i: number) => (i / (points.length - 1)) * 100
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.value)}`).join(' ')
  return (
    <div className="chart" style={{ height: height + 22 }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ height, width: '100%', overflow: 'visible' }}>
        <g className="chart-grid">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2="100" y1={height * f} y2={height * f} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <path d={`${path} L100,${height} L0,${height} Z`} fill={color} opacity={0.1} />
        <path d={path} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {points.map((_, i) => (
          <rect key={i} x={x(i) - 100 / points.length / 2} y={0} width={100 / points.length} height={height} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="chart-dot" style={{ left: `${x(hover)}%`, top: (y(points[hover].value) / height) * height }} />
      )}
      <div className="chart-labels between">
        <span>{points[0].label}</span>
        <span>{points[points.length - 1].label}</span>
      </div>
      {hover !== null && (
        <div className="chart-tip">
          {points[hover].label}: <strong>{format(points[hover].value)}</strong>
        </div>
      )}
    </div>
  )
}

export function Donut({ slices, size = 140, center }: { slices: Bar[]; size?: number; center?: React.ReactNode }) {
  const total = slices.reduce((a, s) => a + s.value, 0)
  const r = 40
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="14" />
        {total > 0 &&
          slices.map((s, i) => {
            const len = (s.value / total) * c
            const el = (
              <circle
                key={i}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="14"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 50 50)"
              />
            )
            offset += len
            return el
          })}
      </svg>
      <div className="donut-center">{center}</div>
    </div>
  )
}

export function Ring({ value, size = 56, color = 'var(--mod)', children }: { value: number; size?: number; color?: string; children?: React.ReactNode }) {
  const r = 42
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 50 50)" />
      </svg>
      <div className="donut-center small">{children}</div>
    </div>
  )
}
