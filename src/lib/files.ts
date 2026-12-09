/** Save text to a file: a "Save as" dialog in the desktop app, a download on the web. */
export { saveTextFile as download } from './platform'

export const csvEscape = (v: unknown) => {
  let s = v === undefined || v === null ? '' : String(v)
  // neutralise spreadsheet formula injection
  if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = "'" + s
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCSV = (rows: unknown[][]) => rows.map((r) => r.map(csvEscape).join(',')).join('\n')

export function pickFile(accept: string): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const f = input.files?.[0]
      if (!f) return resolve(null)
      f.text().then((text) => resolve({ name: f.name, text }), () => resolve(null))
    }
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}
