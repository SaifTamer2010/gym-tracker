import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { ALL_TABLES, db, getMeta, setMeta } from '../db/schema'
import { applyImport, fetchSheet, findUnknownNames, parseLog, SheetError, sheetCsvUrls } from '../db/import'
import { exportBackup, importBackup } from '../db/backup'
import { useOnline } from '../components/useOnline'
import { getApiKey, setApiKey } from '../logic/coach'
import { Button, Card, Icon, Notice, SectionLabel, Spinner, TabBar, TabHeader, cx } from '../components/ui'

type SyncState = { kind: 'idle' } | { kind: 'syncing' } | { kind: 'done'; text: string } | { kind: 'error'; text: string }

function syncedLabel(ts: number | null) {
  if (!ts) return 'Not synced yet'
  const d = new Date(ts)
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const today = new Date().toDateString() === d.toDateString()
  return `Last synced ${today ? 'today' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} at ${time}`
}

export default function Settings() {
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [sync, setSync] = useState<SyncState>({ kind: 'idle' })
  const lastSync = useLiveQuery(() => getMeta<number | null>('lastSync', null), [])
  const fileInput = useRef<HTMLInputElement>(null)
  const online = useOnline()
  const [savedKey, setSavedKey] = useState(getApiKey)
  const [keyInput, setKeyInput] = useState('')
  const [keyError, setKeyError] = useState('')

  function saveKey() {
    const k = keyInput.trim()
    if (!k.startsWith('sk-ant-')) return setKeyError('That doesn’t look like a Claude API key. It starts with sk-ant-.')
    setApiKey(k)
    setSavedKey(k)
    setKeyInput('')
    setKeyError('')
  }

  function removeKey() {
    if (!confirm('Remove your API key from this phone?')) return
    setApiKey('')
    setSavedKey('')
  }

  useEffect(() => {
    getMeta<string>('sheetUrl', '').then(setLink)
  }, [])

  async function runSync() {
    const check = sheetCsvUrls(link)
    if (!check.ok) return setSync({ kind: 'error', text: check.message })
    setSync({ kind: 'syncing' })
    try {
      await setMeta('sheetUrl', link.trim())
      const { rows } = parseLog(await fetchSheet(link))
      const { unknown } = await findUnknownNames(rows)
      // New names need the match step: hand over to the import flow.
      if (unknown.length > 0) return navigate('/import')
      const r = await applyImport(rows, {})
      const parts = [r.sessions && `${r.sessions} new session${r.sessions > 1 ? 's' : ''}`, r.sets && `${r.sets} sets`, r.updated && `${r.updated} notes updated`].filter(Boolean)
      setSync({ kind: 'done', text: parts.length ? `Added ${parts.join(', ')}.` : 'Already up to date.' })
    } catch (e) {
      const err = e as SheetError
      setSync({
        kind: 'error',
        text:
          err.kind === 'private'
            ? 'Google wouldn’t open the sheet. Set Share to “Anyone with the link”, then try again.'
            : err.kind === 'format'
              ? err.message
              : 'Couldn’t reach Google Sheets. Check your connection.',
      })
    }
  }

  async function restore(file: File) {
    if (!confirm('Replace everything on this phone with this backup?')) return
    try {
      await importBackup(file)
      alert('Backup restored.')
      navigate('/')
    } catch (e) {
      alert((e as Error).message)
    }
  }

  async function wipe() {
    if (!confirm('Delete all data on this phone? Export a backup first if you want to keep it.')) return
    await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
      for (const t of ALL_TABLES) await db.table(t).clear()
    })
    setApiKey('')
    localStorage.removeItem('coach:chat')
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="screen">
      <TabHeader title="Settings" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <SectionLabel>Google Sheet</SectionLabel>
        <Card>
          <div className="p-4 flex flex-col gap-3">
            <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
              Google Sheet link
              <input
                type="url"
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={link}
                onChange={(e) => {
                  setLink(e.target.value)
                  if (sync.kind === 'error') setSync({ kind: 'idle' })
                }}
                placeholder="https://docs.google.com/…"
                className={cx(
                  'w-full h-[58px] px-4 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none',
                  sync.kind === 'error' ? 'border-2 border-alert' : 'border border-line-strong',
                )}
              />
            </label>
            {sync.kind === 'error' ? (
              <div className="text-[15px] leading-[21px] font-semibold text-drop">{sync.text}</div>
            ) : sync.kind === 'done' ? (
              <div className="text-[15px] leading-[21px] font-semibold text-up">{sync.text}</div>
            ) : !online ? (
              <div className="text-[15px] font-semibold text-drop">You’re offline. Logging still works; sync when you’re back online.</div>
            ) : (
              <div className="text-[15px] text-muted">{syncedLabel(lastSync ?? null)}</div>
            )}
            <Button onClick={runSync} disabled={!online || !link.trim() || sync.kind === 'syncing'} className="min-h-14">
              {sync.kind === 'syncing' ? (
                <>
                  <span className="scale-50 -my-3 -mx-3">
                    <Spinner />
                  </span>
                  Syncing…
                </>
              ) : (
                <>
                  <Icon name="sync" size={22} /> Sync now
                </>
              )}
            </Button>
          </div>
        </Card>
        <div className="text-sm leading-5 text-muted -mt-1.5">Adds only rows that aren’t on this phone yet, and picks up new trainer notes.</div>

        <SectionLabel className="mt-2">AI coach</SectionLabel>
        <Card>
          <div className="p-4 flex flex-col gap-3">
            {savedKey ? (
              <>
                <div className="text-[17px] font-semibold">Claude API key saved</div>
                <div className="text-[15px] text-muted">
                  Ends in …{savedKey.slice(-4)}. The coach answers inside the app.
                </div>
                <Button variant="ghost" onClick={removeKey}>
                  Remove key
                </Button>
              </>
            ) : (
              <>
                <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
                  Claude API key (optional)
                  <input
                    type="password"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="off"
                    value={keyInput}
                    onChange={(e) => {
                      setKeyInput(e.target.value)
                      setKeyError('')
                    }}
                    placeholder="sk-ant-…"
                    className={cx(
                      'w-full h-[58px] px-4 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none',
                      keyError ? 'border-2 border-alert' : 'border border-line-strong',
                    )}
                  />
                </label>
                {keyError && <div className="text-[15px] leading-[21px] font-semibold text-drop">{keyError}</div>}
                <Button onClick={saveKey} disabled={!keyInput.trim()}>
                  Save key
                </Button>
              </>
            )}
          </div>
        </Card>
        <div className="text-sm leading-5 text-muted -mt-1.5">
          Without a key, the coach makes a message you send to any AI app. With your own key from platform.claude.com, it answers here and you pay Claude for what you use. The key stays on this phone and isn’t in backups.
        </div>

        <SectionLabel className="mt-2">Backup</SectionLabel>
        <Card>
          <button type="button" onClick={exportBackup} className="w-full min-h-[60px] px-4 flex items-center gap-3 text-left border-b border-line">
            <span className="flex-1">
              <span className="block text-[17px] font-semibold">Export backup</span>
              <span className="block text-sm text-muted">Save a file to Files or send it to yourself</span>
            </span>
            <Icon name="chevron" size={20} className="text-muted" />
          </button>
          <button type="button" onClick={() => fileInput.current?.click()} className="w-full min-h-[60px] px-4 flex items-center gap-3 text-left">
            <span className="flex-1">
              <span className="block text-[17px] font-semibold">Restore backup</span>
              <span className="block text-sm text-muted">Replaces everything on this phone</span>
            </span>
            <Icon name="chevron" size={20} className="text-muted" />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) restore(f)
              e.target.value = ''
            }}
          />
        </Card>

        <Notice tone="muted">Your data stays on this phone. Nobody else can see it. It only leaves the phone when you sync your own sheet, or when you ask the coach (then your stats and recent workouts go to Claude).</Notice>

        <button type="button" onClick={wipe} className="self-start mt-2 text-[15px] font-semibold text-drop underline underline-offset-4">
          Delete all data on this phone
        </button>
      </main>
      <TabBar />
    </div>
  )
}
