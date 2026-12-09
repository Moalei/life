/**
 * Where Life keeps its data.
 *  - Desktop app: a JSON file in the user's app-data folder (written atomically by the Rust side,
 *    with a daily backup copy). The file is in the same format as an exported backup.
 *  - Web: localStorage.
 * Writes are debounced so typing in a note doesn't re-serialise the whole app on every keystroke.
 */
import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { desktop, isDesktop } from './platform'
import { todayStr } from './date'

export const STORAGE_KEY = 'life-data-v1'
export const BACKUP_FORMAT = 1

let preloaded: unknown = null
let startupWarning: string | null = null
/** set if the data file couldn't be read: never overwrite it with an empty app */
let saveBlocked = false

/** Desktop: read the data file before the store is created, so the very first render has the user's data. */
export async function preloadData() {
  if (!isDesktop) return
  try {
    const res = await desktop.loadData()
    if (res) preloaded = JSON.parse(res)
    startupWarning = await desktop.takeLoadWarning()
  } catch (e) {
    saveBlocked = true
    startupWarning = `Life couldn’t open your data file, so it won’t save any changes this time (your file is untouched). Restart Life to try again. (${String(e)})`
    return
  }
  if (preloaded === null) {
    // First start of the desktop app: adopt anything this window's localStorage already holds
    try {
      const legacy = localStorage.getItem(STORAGE_KEY)
      if (legacy) preloaded = JSON.parse(legacy).state ?? null
    } catch {
      /* nothing usable */
    }
  }
}

/** A problem found while loading (shown once after start-up). */
export const takeStartupWarning = () => {
  const w = startupWarning
  startupWarning = null
  return w
}

/* ------------------------------------------------------------- save errors */
type ErrorFn = (message: string) => void
let onError: ErrorFn = () => {}
let lastErrorShown = 0
export const onSaveError = (fn: ErrorFn) => {
  onError = fn
}
const reportError = (e: unknown) => {
  // don't flood: at most one message every 30 seconds
  if (Date.now() - lastErrorShown < 30000) return
  lastErrorShown = Date.now()
  const msg = e instanceof Error ? e.message : String(e)
  onError(
    /quota/i.test(msg)
      ? 'Your browser’s storage for Life is full, so recent changes were not saved. Export a backup from Settings now.'
      : `Your latest changes could not be saved: ${msg}`,
  )
}

/* ------------------------------------------------------------------ writes */
let pending: unknown = null
let timer: ReturnType<typeof setTimeout> | undefined
let chain: Promise<void> = Promise.resolve()

export const serialize = (state: unknown, pretty = false) =>
  JSON.stringify({ _app: 'life', _version: BACKUP_FORMAT, _saved: new Date().toISOString(), ...(state as object) }, null, pretty ? 2 : undefined)

/** Write any pending change now. `final` (desktop) also refreshes the copy in the sync folder. */
export function flushSave(final = false): Promise<void> {
  if (timer) clearTimeout(timer)
  timer = undefined
  const state = pending
  pending = null
  if (isDesktop) {
    if (saveBlocked) return chain
    if (state !== null || final) {
      chain = chain.then(() =>
        desktop.saveData(state !== null ? serialize(state) : '', todayStr(), final).catch(reportError),
      )
    }
    return chain
  }
  if (state !== null) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ state, version: 1 }))
    } catch (e) {
      reportError(e)
    }
  }
  return Promise.resolve()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => void flushSave())
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && void flushSave())
}

export function createStorage<S>(): PersistStorage<S> {
  return {
    getItem: () => {
      if (isDesktop) return preloaded ? ({ state: preloaded, version: 1 } as StorageValue<S>) : null
      try {
        const raw = localStorage.getItem(STORAGE_KEY)
        return raw ? (JSON.parse(raw) as StorageValue<S>) : null
      } catch {
        return null
      }
    },
    setItem: (_key, value) => {
      pending = value.state
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => void flushSave(), isDesktop ? 600 : 350)
    },
    removeItem: () => {},
  }
}
