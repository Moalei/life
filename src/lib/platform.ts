/**
 * The bridge to the desktop app (Tauri). In a normal browser every function here falls back to a web
 * equivalent, so the same build runs as a website and as the desktop app.
 */
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'

/** Running inside Life's native app (a computer or an Android phone), not in a browser */
export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
/** The native app on a phone or tablet */
export const isMobileApp = isDesktop && /Android|iPhone|iPad/i.test(navigator.userAgent)
/** The native app on Windows, Mac or Linux: its own title bar, tray and sync folder */
export const isComputerApp = isDesktop && !isMobileApp
/** Apple keyboards say ⌘ where others say Ctrl */
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)
export const modKey = isMac ? '⌘' : 'Ctrl'

export interface BackupFile {
  name: string
  size: number
  /** ms timestamp */
  modified: number
}
export interface SyncFile {
  name: string
  /** the computer that wrote it */
  device: string
  modified: number
  size: number
  /** written by this computer */
  mine: boolean
}
export interface DataInfo {
  device: string
  dataDir: string
  dataFile: string
  backupsDir: string
  backups: BackupFile[]
}
export interface DesktopConfig {
  closeToTray: boolean
  /** a folder (e.g. in OneDrive or Dropbox) where each computer keeps an up-to-date copy of its data */
  syncFolder: string | null
  autostart: boolean
}

export const desktop = {
  loadData: () => invoke<string | null>('load_data'),
  takeLoadWarning: () => invoke<string | null>('take_load_warning'),
  saveData: (json: string, today: string, final = false) => invoke<void>('save_data', { json, today, final }),
  dataInfo: () => invoke<DataInfo>('data_info'),
  readBackup: (name: string) => invoke<string>('read_backup', { name }),
  writeSafetyBackup: (json: string, label: string) => invoke<string>('write_safety_backup', { json, label }),
  getConfig: () => invoke<DesktopConfig>('get_config'),
  setConfig: (config: Partial<DesktopConfig>) => invoke<DesktopConfig>('set_config', { config }),
  pickFolder: () => invoke<string | null>('pick_folder'),
  listSyncFiles: () => invoke<SyncFile[]>('list_sync_files'),
  readSyncFile: (name: string) => invoke<string>('read_sync_file', { name }),
  /** copies from other computers that are newer than this computer's data and haven't been offered yet */
  syncUpdates: () => invoke<SyncFile[]>('sync_updates'),
  markSyncSeen: (name: string, modified: number) => invoke<void>('mark_sync_seen', { name, modified }),
  openPath: (path: string) => invoke<void>('open_path', { path }),
  notify: (title: string, body?: string) => invoke<void>('notify', { title, body: body ?? '' }),
  /** phone only: let the system show these later, even when Life is closed */
  scheduleNotifications: (items: { id: number; title: string; body: string; at: number }[]) => invoke<void>('schedule_notifications', { items }),
  quit: () => invoke<void>('quit_app'),
  onQuitRequested: (fn: () => void) => listen('life://quit-requested', fn),
}

/**
 * Save text to a file the user chooses. Desktop: the system "Save as" dialog. Web: a download.
 * Resolves to false if the user cancelled.
 */
export async function saveTextFile(filename: string, text: string, mime = 'text/plain'): Promise<boolean> {
  filename = filename.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim() || 'life-export'
  // Excel only reads UTF-8 CSV files correctly (accents, €, emoji) when they start with a byte-order mark
  if (mime === 'text/csv' && !text.startsWith('\ufeff')) text = '\ufeff' + text
  if (isDesktop) {
    const ext = filename.includes('.') ? filename.split('.').pop()! : 'txt'
    const path = await invoke<string | null>('save_text_file', { filename, contents: text, ext })
    return path !== null
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

/** Open http(s)/mailto links in the system browser (the desktop window never navigates away from Life). */
export function openExternal(url: string) {
  if (isDesktop) void invoke('open_url', { url })
  else window.open(url, '_blank', 'noopener,noreferrer')
}
