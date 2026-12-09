import { useEffect, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { isMac } from '../lib/platform'
import { cx } from './ui'

/** The desktop window's top edge: a strip you can drag (double-click to maximize) and, except on a Mac,
 *  Life's own minimize / maximize / close buttons. On a Mac the system's buttons sit in the strip instead. */
export default function TitleBar() {
  const [maximized, setMaximized] = useState(false)
  const [focused, setFocused] = useState(true)

  useEffect(() => {
    const win = getCurrentWindow()
    const sync = () => void win.isMaximized().then(setMaximized).catch(() => {})
    sync()
    const stop = [win.onResized(sync), win.onFocusChanged(({ payload }) => setFocused(payload))]
    return () => stop.forEach((p) => void p.then((f) => f()).catch(() => {}))
  }, [])

  const win = () => getCurrentWindow()
  return (
    <header className={cx('titlebar', !focused && 'blurred')} data-tauri-drag-region>
      <div className="tb-side" data-tauri-drag-region />
      <div className="tb-fill" data-tauri-drag-region />
      {!isMac && (
        <div className="tb-controls">
          <button className="tb-btn" onClick={() => void win().minimize()} aria-label="Minimize" title="Minimize" tabIndex={-1}>
            <svg viewBox="0 0 10 10" aria-hidden>
              <path d="M0 5.5h10" />
            </svg>
          </button>
          <button className="tb-btn" onClick={() => void win().toggleMaximize()} aria-label={maximized ? 'Restore' : 'Maximize'} title={maximized ? 'Restore' : 'Maximize'} tabIndex={-1}>
            <svg viewBox="0 0 10 10" aria-hidden>
              {maximized ? (
                <>
                  <rect x="0.5" y="2.5" width="7" height="7" rx="1" />
                  <path d="M2.5 2.5v-1a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" />
                </>
              ) : (
                <rect x="0.5" y="0.5" width="9" height="9" rx="1.2" />
              )}
            </svg>
          </button>
          <button className="tb-btn tb-close" onClick={() => void win().close()} aria-label="Close" title="Close" tabIndex={-1}>
            <svg viewBox="0 0 10 10" aria-hidden>
              <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" />
            </svg>
          </button>
        </div>
      )}
    </header>
  )
}
