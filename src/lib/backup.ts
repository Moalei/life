import { useStore } from '../store'
import { todayStr } from './date'
import { saveTextFile } from './platform'

/** Save a full JSON backup where the user chooses, and remember when we did it. Resolves false if cancelled. */
export async function backupNow(): Promise<boolean> {
  const s = useStore.getState()
  const ok = await saveTextFile(`life-backup-${todayStr()}.json`, s.exportJSON(), 'application/json')
  if (ok) s.patchSettings({ lastBackup: Date.now(), backupNagUntil: undefined })
  return ok
}

export const daysSince = (ms?: number) => (ms ? Math.floor((Date.now() - ms) / 86400000) : Infinity)
