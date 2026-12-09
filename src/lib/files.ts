/** Save text to a file: a "Save as" dialog in the desktop app, a download on the web. */
export { saveTextFile as download } from './platform'

export const csvEscape = (v: unknown) => {
  let s = v === undefined || v === null ? '' : String(v)
  // neutralise spreadsheet formula injection
  if (/^[=+\-@]/.test(s) && Number.isNaN(Number(s))) s = "'" + s
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCSV = (rows: unknown[][]) => rows.map((r) => r.map(csvEscape).join(',')).join('\n')

/** Files from banks and spreadsheets aren't always UTF-8: Excel's "CSV" is often Windows-1252, its "Unicode text" is UTF-16 */
function decodeText(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf)
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    return new TextDecoder('windows-1252').decode(b)
  }
}

export function pickFile(accept: string): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = () => {
      const f = input.files?.[0]
      if (!f) return resolve(null)
      f.arrayBuffer().then((buf) => resolve({ name: f.name, text: decodeText(buf) }), () => resolve(null))
    }
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}
