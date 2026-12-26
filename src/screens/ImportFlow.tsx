import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, getMeta, setMeta } from '../db/schema'
import { seedDefaultProgram } from '../db/seed'
import { requestPersistentStorage } from '../db/backup'
import {
  applyImport,
  fetchSheet,
  findUnknownNames,
  parseLog,
  previewImport,
  SheetError,
  sheetCsvUrls,
  type NameChoice,
  type SheetRow,
  type UnknownName,
} from '../db/import'
import { BackHeader, Button, Card, Footer, Icon, Row, Spinner, Steps, cx } from '../components/ui'
import { formatDate } from '../logic/dates'
import { useOnline } from '../components/useOnline'
import { fmtKg } from '../logic/progression'

type Step = 'link' | 'reading' | 'failed' | 'match' | 'preview' | 'saving'

type Preview = Awaited<ReturnType<typeof previewImport>>

export default function ImportFlow() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const fromWelcome = params.get('from') === 'welcome'
  const exitTo = fromWelcome ? '/welcome' : '/settings'

  const [step, setStep] = useState<Step>('link')
  const [link, setLink] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ title: string; body: string }>({ title: '', body: '' })
  const [rows, setRows] = useState<SheetRow[]>([])
  const [skippedRows, setSkippedRows] = useState(0)
  const [matched, setMatched] = useState(0)
  const [unknown, setUnknown] = useState<UnknownName[]>([])
  const [choices, setChoices] = useState<Record<string, NameChoice>>({})
  const [preview, setPreview] = useState<Preview | null>(null)
  const abort = useRef<AbortController | null>(null)
  const online = useOnline()

  const exercises = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [])
  const exName = new Map(exercises?.map((e) => [e.id, e]) ?? [])

  useEffect(() => {
    getMeta<string>('sheetUrl', '').then((u) => u && setLink(u))
  }, [])

  async function paste() {
    try {
      const t = await navigator.clipboard.readText()
      if (t) {
        setLink(t.trim())
        setLinkError(null)
      }
    } catch {
      /* the user can long-press the field and paste */
    }
  }

  async function read() {
    const check = sheetCsvUrls(link)
    if (!check.ok) {
      setLinkError(check.message)
      return
    }
    setStep('reading')
    abort.current = new AbortController()
    try {
      // The program is needed to match names and days.
      await seedDefaultProgram()
      const csv = await fetchSheet(link, abort.current.signal)
      const parsed = parseLog(csv)
      if (parsed.rows.length === 0) throw new SheetError('format', 'No sets found in this sheet.')
      await setMeta('sheetUrl', link.trim())
      setRows(parsed.rows)
      setSkippedRows(parsed.skipped)
      const names = await findUnknownNames(parsed.rows)
      setMatched(names.matched)
      setUnknown(names.unknown)
      const initial: Record<string, NameChoice> = {}
      for (const u of names.unknown) initial[u.name] = 'new'
      setChoices(initial)
      if (names.unknown.length > 0) setStep('match')
      else await goPreview(parsed.rows, initial)
    } catch (e) {
      if ((e as Error).name === 'AbortError') return setStep('link')
      const err = e as SheetError
      if (err.kind === 'private') {
        setFailure({
          title: 'Google wouldn’t open the sheet',
          body: 'It’s probably still private. Set Share to “Anyone with the link”, then try again. Nothing was imported.',
        })
      } else if (err.kind === 'format') {
        setFailure({ title: 'This sheet doesn’t look like a gym log', body: `${err.message} Nothing was imported.` })
      } else {
        setFailure({ title: 'Couldn’t reach Google Sheets', body: 'Check your connection, then try again. Nothing was imported.' })
      }
      setStep('failed')
    }
  }

  async function goPreview(r = rows, c = choices) {
    setPreview(await previewImport(r, c))
    setStep('preview')
  }

  async function confirm() {
    setStep('saving')
    await applyImport(rows, choices)
    await requestPersistentStorage()
    navigate('/', { replace: true })
  }

  async function useDefault() {
    await seedDefaultProgram()
    navigate('/', { replace: true })
  }

  // ---------- Screens ----------

  if (step === 'reading' || step === 'saving') {
    return (
      <div className="screen">
        <BackHeader title="Import" icon="close" onBack={() => abort.current?.abort()} />
        <main className="scroll px-4 flex flex-col items-center justify-center gap-5 text-center">
          <Spinner />
          <div>
            <div className="text-2xl font-extrabold tracking-[-0.5px]">{step === 'saving' ? 'Saving your sessions' : 'Reading your sheet'}</div>
            <div className="mt-1.5 text-base text-muted">This takes a few seconds</div>
          </div>
        </main>
        {step === 'reading' && (
          <Footer>
            <Button variant="ghost" onClick={() => abort.current?.abort()}>
              Cancel
            </Button>
          </Footer>
        )}
      </div>
    )
  }

  if (step === 'failed') {
    return (
      <div className="screen">
        <BackHeader title="Import" icon="close" onBack={() => setStep('link')} />
        <main className="scroll px-4 flex flex-col justify-center gap-3.5">
          <span className="w-14 h-14 rounded-2xl bg-drop-bg border border-drop-line text-alert flex items-center justify-center">
            <Icon name="alert" size={28} />
          </span>
          <h2 className="m-0 text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]">{failure.title}</h2>
          <p className="m-0 text-base leading-[23px] text-muted">{failure.body}</p>
        </main>
        <Footer>
          <Button onClick={() => setStep('link')}>Try again</Button>
          {fromWelcome && (
            <Button variant="ghost" onClick={useDefault}>
              Use default program
            </Button>
          )}
        </Footer>
      </div>
    )
  }

  if (step === 'match') {
    const left = unknown.filter((u) => choices[u.name] === 'skip').length
    return (
      <div className="screen">
        <BackHeader title="Import" onBack={() => setStep('link')} />
        <Steps step={2} of={3} />
        <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
          <div className="pt-2 pb-1.5">
            <h2 className="m-0 text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]">
              Match {unknown.length} name{unknown.length > 1 ? 's' : ''}
            </h2>
            <p className="mt-2 mb-0 text-base leading-[23px] text-muted">
              {matched} exercise{matched === 1 ? '' : 's'} matched on their own. Pick what these are.
            </p>
          </div>
          {unknown.map((u) => {
            const v = choices[u.name]
            const others = (exercises ?? []).filter((e) => !u.suggestions.includes(e.id))
            return (
              <Card key={u.name}>
                <div className="pt-3.5 px-4 pb-4">
                  <div className="flex justify-between items-baseline gap-3">
                    <span className="text-lg leading-6 font-bold">“{u.name}”</span>
                    <span className="text-sm text-muted flex-none">{u.sets} sets</span>
                  </div>
                  <div className="relative mt-2.5">
                    <select
                      aria-label={`Match ${u.name}`}
                      value={String(v)}
                      onChange={(e) => {
                        const val = e.target.value
                        setChoices({ ...choices, [u.name]: val === 'new' || val === 'skip' ? val : Number(val) })
                      }}
                      className={cx(
                        'appearance-none w-full h-[52px] pl-3.5 pr-11 rounded-[13px] border bg-raised text-[17px] font-semibold',
                        v === 'skip' ? 'border-alert text-drop' : 'border-line-strong text-ink',
                      )}
                    >
                      <option value="new">Add as new exercise</option>
                      {u.suggestions.map((id) => (
                        <option key={id} value={id}>
                          {exName.get(id)?.name}
                        </option>
                      ))}
                      {others.length > 0 && (
                        <optgroup label="All exercises">
                          {others.map((e) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <option value="skip">Leave out</option>
                    </select>
                    <span className="absolute right-3.5 top-[15px] pointer-events-none text-muted">
                      <Icon name="down" size={22} />
                    </span>
                  </div>
                </div>
              </Card>
            )
          })}
        </main>
        <Footer>
          {left > 0 && (
            <div className="text-center text-[15px] text-muted">
              {left} name{left > 1 ? 's' : ''} left out. You can import again later.
            </div>
          )}
          <Button onClick={() => goPreview()}>Continue</Button>
        </Footer>
      </div>
    )
  }

  if (step === 'preview' && preview) {
    const latest = preview.latest
    return (
      <div className="screen">
        <BackHeader title="Import" onBack={() => setStep(unknown.length ? 'match' : 'link')} />
        <Steps step={3} of={3} />
        <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
          <div className="pt-2 pb-1.5">
            <h2 className="m-0 text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]">Does this look right?</h2>
            <p className="mt-2 mb-0 text-base leading-[23px] text-muted">Check the latest session against your sheet.</p>
          </div>
          <Card>
            <div className="flex">
              <div className="flex-1 py-[18px] px-4">
                <div className="text-[52px] leading-[54px] font-extrabold tracking-[-2px]">{preview.sessions}</div>
                <div className="mt-0.5 text-base text-muted">sessions</div>
              </div>
              <div className="w-px bg-line" />
              <div className="flex-1 py-[18px] px-4">
                <div className="text-[52px] leading-[54px] font-extrabold tracking-[-2px]">{preview.sets}</div>
                <div className="mt-0.5 text-base text-muted">sets</div>
              </div>
            </div>
          </Card>
          {latest.length > 0 && (
            <Card>
              <Row title={latest[0].dayName || 'Session'} sub={`${formatDate(latest[0].date)}, latest session`} />
              {latest.map((r, i) => {
                const ex = exercises?.find((e) => e.name.toLowerCase() === r.exercise.toLowerCase())
                const timed = ex?.timed || r.kg == null
                const unit = ex?.perHand ? 'kg/hand' : 'kg'
                return (
                  <Row
                    key={i}
                    last={i === latest.length - 1}
                    title={r.exercise}
                    sub={timed ? `${r.values.join('/')} ${ex?.timed ? 'sec' : 'reps'}` : `${fmtKg(r.kg!)} ${unit} · ${r.values.join('/')}`}
                  />
                )
              })}
            </Card>
          )}
          {(skippedRows > 0 || preview.left > 0) && (
            <div className="text-[15px] leading-[21px] text-muted">
              {[
                skippedRows > 0 && `${skippedRows} row${skippedRows > 1 ? 's' : ''} had no date or sets`,
                preview.left > 0 && `${preview.left} row${preview.left > 1 ? 's' : ''} use names you left out`,
              ]
                .filter(Boolean)
                .join(', and ')}{' '}
              and will be skipped.
            </div>
          )}
          <div className="text-[15px] leading-[21px] text-muted">Sessions already on this phone are not added twice.</div>
        </main>
        <Footer>
          <Button onClick={confirm}>Confirm import</Button>
        </Footer>
      </div>
    )
  }

  // step === 'link'
  return (
    <div className="screen">
      <BackHeader title="Import" to={exitTo} />
      <Steps step={1} of={3} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <div className="pt-2 pb-1.5">
          <h2 className="m-0 text-[28px] leading-[34px] font-extrabold tracking-[-0.6px]">Paste your sheet link</h2>
          <p className="mt-2 mb-0 text-base leading-[23px] text-muted">
            In Google Sheets, tap Share and set access to “Anyone with the link”. Then copy the link. Open the Log tab first so the link points to it.
          </p>
        </div>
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
              setLinkError(null)
            }}
            placeholder="https://docs.google.com/…"
            aria-invalid={!!linkError}
            className={cx(
              'w-full h-[58px] px-4 rounded-[14px] bg-surface text-ink text-[17px] font-medium outline-none',
              linkError ? 'border-2 border-alert' : 'border border-line-strong focus:border-ink-soft',
            )}
          />
        </label>
        {!online && <div className="-mt-1.5 text-[15px] leading-[21px] font-semibold text-drop">You’re offline. Connect to read your sheet.</div>}
        {linkError && <div className="-mt-1.5 text-[15px] leading-[21px] font-semibold text-drop">{linkError}</div>}
        <Button variant={linkError ? 'secondary' : 'ghost'} onClick={paste} className="min-h-[52px]">
          Paste from clipboard
        </Button>
      </main>
      <Footer>
        <Button onClick={read} disabled={!online || !link.trim() || !!linkError}>
          Read my sheet
        </Button>
      </Footer>
    </div>
  )
}
