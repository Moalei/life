import { create } from 'zustand'
import { parseBackup, type BackupInfo } from '../store'
import { say } from './dialog'
import { pickFile } from './files'

/** The backup being previewed in the import dialog (rendered once, by ImportHost in the app shell). */
export const useImporter = create<{ pending: { info: BackupInfo; source: string } | null }>(() => ({ pending: null }))

/** Check a backup's text and open the import preview for it. */
export function openImport(text: string, source: string) {
  try {
    useImporter.setState({ pending: { info: parseBackup(text), source } })
  } catch (e) {
    say(e instanceof Error ? e.message : 'Could not read that file.', 'error')
  }
}

export async function chooseImportFile() {
  const file = await pickFile('.json,application/json')
  if (file) openImport(file.text, file.name)
}
