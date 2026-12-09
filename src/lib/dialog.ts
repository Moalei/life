import { create } from 'zustand'

export interface AskOptions {
  title?: string
  message: string
  /** label of the confirming button */
  confirm?: string
  cancel?: string
  danger?: boolean
}
interface Pending extends AskOptions {
  resolve: (ok: boolean) => void
}

export const useDialog = create<{ pending: Pending | null }>(() => ({ pending: null }))

/** A styled replacement for window.confirm(). Resolves true if the user confirmed. */
export function ask(opts: AskOptions | string): Promise<boolean> {
  const o = typeof opts === 'string' ? { message: opts } : opts
  useDialog.getState().pending?.resolve(false)
  return new Promise((resolve) => useDialog.setState({ pending: { ...o, resolve } }))
}

/* A short-lived message at the bottom of the window ("Backup saved", errors…) */
export interface Snack {
  id: number
  text: string
  tone?: 'error'
  at: number
}
let n = 0
export const useSnack = create<{ snack: Snack | null }>(() => ({ snack: null }))
export const say = (text: string, tone?: 'error') => useSnack.setState({ snack: { id: ++n, text, tone, at: Date.now() } })
