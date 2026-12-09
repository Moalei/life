import { useCallback, useEffect, useState } from 'react'
import { useStore } from '../store'
import { Card, Modal, cx } from './ui'
import { Icon } from './Icon'
import { backupNow, daysSince } from '../lib/backup'
import { ask, say } from '../lib/dialog'
import { chooseImportFile, openImport, useImporter } from '../lib/importer'
import { desktop, isComputerApp, isDesktop, isMac, isMobileApp, type DataInfo, type DesktopConfig, type SyncFile } from '../lib/platform'
import { ago } from '../lib/reminders'

export const fmtWhen = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const fmtSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`)

/** Preview a backup and choose how to bring it in. Opened with openImport(). */
export function ImportHost() {
  const pending = useImporter((s) => s.pending)
  const importData = useStore((s) => s.importData)
  const [mode, setMode] = useState<'replace' | 'merge'>('replace')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setMode('replace')
    setBusy(false)
  }, [pending])
  if (!pending) return null
  const { info, source } = pending
  const close = () => useImporter.setState({ pending: null })

  const apply = async () => {
    setBusy(true)
    try {
      // Desktop: keep a copy of what's here now, in the backups folder, before changing anything
      if (isDesktop) await desktop.writeSafetyBackup(useStore.getState().exportJSON(), 'before-import')
      importData(info.data, mode)
      close()
    } catch (e) {
      say(`Import failed: ${e instanceof Error ? e.message : String(e)}`, 'error')
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Import a backup"
      onClose={close}
      footer={
        <>
          <button className="btn" onClick={close}>
            Cancel
          </button>
          <button className={cx('btn', mode === 'replace' ? 'btn-danger-solid' : 'btn-primary')} onClick={apply} disabled={busy}>
            {mode === 'replace' ? 'Replace my data' : 'Merge into my data'}
          </button>
        </>
      }
    >
      <div className="stack" style={{ gap: 14 }}>
        <div>
          <div className="truncate">
            <strong>{source}</strong>
          </div>
          <div className="muted small">{info.when ? `Made ${fmtWhen(info.when)} (${ago(info.when)})` : 'Date unknown'}</div>
        </div>
        <div className="row gap-s wrap">
          {info.counts.length ? (
            info.counts.map((c) => (
              <span key={c.label} className="chip">
                {c.n} {c.label}
              </span>
            ))
          ) : (
            <span className="muted small">This backup is empty.</span>
          )}
        </div>
        <div className="choice-list" role="radiogroup" aria-label="How to import">
          <label className={cx('choice', mode === 'replace' && 'on')}>
            <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            <span>
              <strong>Replace</strong>
              <span className="muted small block">Use exactly what’s in the backup. Best for moving to this device, or picking up where you left off on another one.</span>
            </span>
          </label>
          <label className={cx('choice', mode === 'merge' && 'on')}>
            <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
            <span>
              <strong>Merge</strong>
              <span className="muted small block">Keep everything here and add anything that’s only in the backup. Best for combining two devices.</span>
            </span>
          </label>
        </div>
        <p className="muted small">
          {isDesktop ? 'A copy of your current data is saved to your backups first, and you can undo the import right after.' : 'You can undo the import right after.'}
        </p>
      </div>
    </Modal>
  )
}

/** Desktop: when Life starts, offer newer data that another computer left in the sync folder. */
export async function checkSyncFolder() {
  if (!isComputerApp) return
  try {
    const updates = await desktop.syncUpdates()
    const latest = updates.sort((a, b) => b.modified - a.modified)[0]
    if (!latest) return
    for (const f of updates) await desktop.markSyncSeen(f.name, f.modified)
    const yes = await ask({
      title: 'Newer data from another computer',
      message: `“${latest.device}” saved Life data to your sync folder ${ago(latest.modified)} (${fmtWhen(latest.modified)}).\nWould you like to bring it in here?`,
      confirm: 'Review import',
      cancel: 'Not now',
    })
    if (yes) openImport(await desktop.readSyncFile(latest.name), `From ${latest.device} · sync folder`)
  } catch {
    /* sync folder unavailable (e.g. USB stick not plugged in) */
  }
}

export function DataCard() {
  const settings = useStore((s) => s.settings)
  const resetAll = useStore((s) => s.resetAll)
  const loadDemo = useStore((s) => s.loadDemo)
  const pending = useImporter((s) => s.pending)
  const [info, setInfo] = useState<DataInfo | null>(null)
  const [showAll, setShowAll] = useState(false)

  const refresh = useCallback(() => {
    if (isDesktop) desktop.dataInfo().then(setInfo, () => {})
  }, [])
  // refresh the backup list after an import (a safety copy was added)
  useEffect(refresh, [refresh, pending])

  const restore = async (name: string) => {
    try {
      openImport(await desktop.readBackup(name), `Automatic backup · ${name}`)
    } catch (e) {
      say(String(e), 'error')
    }
  }

  const since = daysSince(settings.lastBackup)
  const backups = info?.backups ?? []
  return (
    <Card title="Your data" icon="download">
      <div className="stack" style={{ gap: 18 }}>
        <p className="muted small">
          {isDesktop
            ? `Everything is saved on this ${isMobileApp ? 'phone' : 'computer'} as you go. Nothing is sent anywhere. Life also keeps a daily copy for the last 30 days.${isMobileApp ? ' Uninstalling the app erases them, so export a backup now and then.' : ''}`
            : 'Everything is stored privately in this browser on this device — nothing is sent anywhere. Export backups regularly: clearing your browser data erases Life’s data too.'}
        </p>

        <div className="data-block">
          <h4>Move between devices</h4>
          <p className="muted small">
            Export a backup file, copy it to the other device (USB stick, email, cloud drive…), then choose <em>Import backup</em> there. Backups work in the desktop app on Windows, Mac
            and Linux and in the web version. Last export:{' '}
            <strong>{settings.lastBackup ? (since === 0 ? 'today' : since === 1 ? 'yesterday' : `${since} days ago`) : 'never'}</strong>.
          </p>
          <div className="row gap wrap">
            <button className="btn btn-primary" onClick={async () => (await backupNow()) && say('Backup saved.')}>
              <Icon name="download" size={15} /> Export backup…
            </button>
            <button className="btn" onClick={chooseImportFile}>
              <Icon name="upload" size={15} /> Import backup…
            </button>
          </div>
        </div>

        {isDesktop && info && (
          <div className="data-block">
            <h4>Saved on this {isMobileApp ? 'phone' : 'computer'}</h4>
            {!isMobileApp && (
            <div className="row gap-s wrap small">
              <code className="path" title={info.dataFile}>
                {info.dataFile}
              </code>
              <button className="btn btn-sm" onClick={() => void desktop.openPath(info.dataDir)}>
                <Icon name="folder" size={14} /> Open folder
              </button>
            </div>
            )}
            {backups.length > 0 && (
              <>
                <div className="field-label" style={{ marginTop: 14 }}>
                  Automatic backups
                </div>
                <div className="list backup-list">
                  {(showAll ? backups : backups.slice(0, 4)).map((b) => (
                    <div key={b.name} className="list-item">
                      <Icon name="clock" size={15} />
                      <span className="grow truncate">
                        {fmtWhen(b.modified)}
                        {b.name.includes('before-import') && <span className="muted"> · before an import</span>}
                      </span>
                      <span className="muted small">{fmtSize(b.size)}</span>
                      <button className="btn btn-sm" onClick={() => restore(b.name)}>
                        Restore…
                      </button>
                    </div>
                  ))}
                </div>
                {backups.length > 4 && (
                  <button className="btn btn-sm btn-ghost" style={{ marginTop: 6 }} onClick={() => setShowAll((v) => !v)}>
                    {showAll ? 'Show fewer' : `Show all ${backups.length}`}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="data-block">
          <h4>Start over</h4>
          <div className="row gap wrap">
            <button
              className="btn"
              onClick={async () => {
                if (await ask({ title: 'Load sample data?', message: 'Life will be filled with an example week so you can explore. This replaces your current data — you can undo it right after.', confirm: 'Load sample data' })) loadDemo()
              }}
            >
              <Icon name="sparkle" size={15} /> Load sample data
            </button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                if (await ask({ title: 'Erase everything?', message: 'All of your data in Life will be deleted. Export a backup first if you might want it back.', confirm: 'Erase everything', danger: true })) resetAll()
              }}
            >
              Erase everything
            </button>
          </div>
        </div>
      </div>
    </Card>
  )
}

const tray = isMac ? 'menu bar' : 'tray'

/** Desktop-only preferences: tray, start with the computer, sync folder. */
export function DesktopCard() {
  const [cfg, setCfg] = useState<DesktopConfig | null>(null)
  const [files, setFiles] = useState<SyncFile[] | null>(null)

  useEffect(() => {
    desktop.getConfig().then(setCfg, () => {})
  }, [])

  const loadFiles = useCallback(() => {
    desktop.listSyncFiles().then(setFiles, () => setFiles(null))
  }, [])
  useEffect(() => {
    if (cfg?.syncFolder) loadFiles()
    else setFiles(null)
  }, [cfg?.syncFolder, loadFiles])

  const change = async (patch: Partial<DesktopConfig>) => {
    try {
      setCfg(await desktop.setConfig(patch))
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), 'error')
    }
  }

  const choose = async () => {
    const f = await desktop.pickFolder()
    if (!f) return
    await change({ syncFolder: f })
    say('Sync folder set — a copy of your data is kept there as you work.')
  }

  const importFrom = async (f: SyncFile) => {
    try {
      openImport(await desktop.readSyncFile(f.name), `From ${f.device} · sync folder`)
      await desktop.markSyncSeen(f.name, f.modified)
    } catch (e) {
      say(String(e), 'error')
    }
  }

  if (!cfg) return null
  const others = files?.filter((f) => !f.mine) ?? []
  const mine = files?.find((f) => f.mine)
  return (
    <Card title="Desktop app" icon="monitor">
      <div className="stack" style={{ gap: 16 }}>
        <label className="row gap-s align-start">
          <input type="checkbox" checked={cfg.closeToTray} onChange={(e) => change({ closeToTray: e.target.checked })} />
          <span>
            Keep Life running in the {tray} when I close the window
            <span className="muted small block">So reminders still pop up. Quit from the {tray} icon.</span>
          </span>
        </label>
        <label className="row gap-s align-start">
          <input type="checkbox" checked={cfg.autostart} onChange={(e) => change({ autostart: e.target.checked })} />
          <span>
            Start Life when I sign in
            <span className="muted small block">Opens quietly in the {tray}.</span>
          </span>
        </label>

        <div className="data-block">
          <h4>Sync folder</h4>
          <p className="muted small">
            Pick a folder your computers share — OneDrive, Dropbox, Google Drive, a network drive or a USB stick. Each computer keeps an up-to-date copy of its data there (it never
            overwrites another computer’s copy). When another computer has saved newer data, Life offers to bring it in when it starts, or you can import it below.
          </p>
          {cfg.syncFolder ? (
            <div className="stack" style={{ gap: 10 }}>
              <div className="row gap-s wrap small">
                <code className="path" title={cfg.syncFolder}>
                  {cfg.syncFolder}
                </code>
                <button className="btn btn-sm" onClick={() => void desktop.openPath(cfg.syncFolder!)}>
                  <Icon name="folder" size={14} /> Open
                </button>
                <button className="btn btn-sm" onClick={choose}>
                  Change…
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => change({ syncFolder: null })}>
                  Stop syncing
                </button>
              </div>
              {files === null ? (
                <p className="small" style={{ color: 'var(--danger)' }}>
                  Can’t open that folder right now (is the drive connected?).
                </p>
              ) : (
                <div className="list backup-list">
                  {mine && (
                    <div className="list-item">
                      <Icon name="monitor" size={15} />
                      <span className="grow truncate">
                        This computer ({mine.device}) <span className="muted">· updated {ago(mine.modified)}</span>
                      </span>
                    </div>
                  )}
                  {others.map((f) => (
                    <div key={f.name} className="list-item">
                      <Icon name="sync" size={15} />
                      <span className="grow truncate">
                        {f.device} <span className="muted">· saved {fmtWhen(f.modified)}</span>
                      </span>
                      <button className="btn btn-sm" onClick={() => importFrom(f)}>
                        Import…
                      </button>
                    </div>
                  ))}
                  {!others.length && <p className="muted small">No other computers have saved here yet. Set the same folder in Life on your other computer.</p>}
                </div>
              )}
              <div>
                <button className="btn btn-sm btn-ghost" onClick={loadFiles}>
                  <Icon name="sync" size={14} /> Refresh
                </button>
              </div>
            </div>
          ) : (
            <button className="btn" onClick={choose}>
              <Icon name="folder" size={15} /> Choose a sync folder…
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}
