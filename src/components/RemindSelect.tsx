import { REMIND_OPTIONS } from '../lib/reminders'
import { Field } from './ui'

export default function RemindSelect({ value, onChange, label = 'Reminder', hint }: { value?: number; onChange: (v?: number) => void; label?: string; hint?: string }) {
  const options = REMIND_OPTIONS.some((o) => o.value === value) || value === undefined ? REMIND_OPTIONS : [...REMIND_OPTIONS, { value: value!, label: `${value} minutes before` }]
  return (
    <Field label={label} hint={hint}>
      <select value={value === undefined ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}>
        <option value="">No reminder</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  )
}
