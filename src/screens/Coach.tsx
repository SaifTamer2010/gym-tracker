import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { askCoach, buildCopyPrompt, CoachError, copyText, DEFAULT_QUESTION, getApiKey, shareOrCopy, type ChatMsg } from '../logic/coach'
import { useOnline } from '../components/useOnline'
import { parseActions } from '../logic/aiActions'
import AiActionsReview from '../components/AiActionsReview'
import { BackHeader, Button, Card, Icon, Notice, cx } from '../components/ui'

const CHAT_STORE = 'coach:chat'

const SUGGESTIONS = [DEFAULT_QUESTION, 'Which lifts are stuck, and how do I fix them?', 'Is my weight changing at a good speed for my goal?']

/** While the answer is still streaming, hide the half-written changes block. */
function visibleText(content: string, streaming: boolean) {
  if (!streaming) return parseActions(content).text
  const cut = content.search(/```(?:json)?\s*\{|\{"gymTracker"/)
  return (cut >= 0 ? content.slice(0, cut) : content).trimEnd()
}

function PasteAnswer() {
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<ReturnType<typeof parseActions> | null>(null)
  return (
    <Card>
      <div className="p-4 flex flex-col gap-3">
        <div className="text-[17px] leading-[24px] font-semibold">Got an answer back?</div>
        <div className="text-[15px] leading-[21px] text-muted">Copy the AI’s whole answer and paste it here. The app finds the changes it suggests and lets you accept them.</div>
        <textarea
          rows={4}
          value={answer}
          onChange={(e) => {
            setAnswer(e.target.value)
            setResult(null)
          }}
          placeholder="Paste the AI’s answer"
          className="w-full px-4 py-3 rounded-[14px] bg-bg text-ink text-[16px] font-medium outline-none border border-line-strong resize-none"
        />
        <Button variant="secondary" disabled={!answer.trim()} onClick={() => setResult(parseActions(answer))}>
          Read changes
        </Button>
        {result && !result.actions.length && (
          <div className="text-[15px] font-semibold text-muted">{result.found ? 'Found the changes block, but couldn’t read any changes in it.' : 'No changes found in this answer.'}</div>
        )}
        {result && result.actions.length > 0 && <AiActionsReview actions={result.actions} skipped={result.skipped} />}
      </div>
    </Card>
  )
}

function loadChat(): ChatMsg[] {
  try {
    return JSON.parse(localStorage.getItem(CHAT_STORE) ?? '[]')
  } catch {
    return []
  }
}

export default function Coach() {
  const hasKey = !!getApiKey()
  const online = useOnline()
  const [chat, setChat] = useState<ChatMsg[]>(loadChat)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const abort = useRef<AbortController | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!busy) localStorage.setItem(CHAT_STORE, JSON.stringify(chat))
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [chat, busy])

  useEffect(() => () => abort.current?.abort(), [])

  async function copyForAI(q: string) {
    const prompt = await buildCopyPrompt(q)
    const r = await shareOrCopy(prompt)
    setCopied(r === 'copied' ? 'Copied. Paste it into Claude, ChatGPT or any AI app.' : r === 'shared' ? '' : 'Couldn’t copy. Try again.')
  }

  async function send(q: string) {
    const question = q.trim()
    if (!question || busy) return
    setError('')
    setText('')
    const history: ChatMsg[] = [...chat, { role: 'user', content: question }]
    setChat([...history, { role: 'assistant', content: '' }])
    setBusy(true)
    abort.current = new AbortController()
    try {
      await askCoach(
        getApiKey(),
        history,
        (delta) =>
          setChat((c) => {
            const next = c.slice()
            const last = next[next.length - 1]
            next[next.length - 1] = { ...last, content: last.content + delta }
            return next
          }),
        abort.current.signal,
      )
    } catch (e) {
      setError(e instanceof CoachError ? e.message : 'Something went wrong. Try again.')
      // Drop the empty answer, keep the question so it can be resent.
      setChat((c) => (c[c.length - 1]?.content ? c : c.slice(0, -2)))
      setText(question)
    } finally {
      setBusy(false)
      abort.current = null
    }
  }

  function clear() {
    if (!confirm('Clear this chat?')) return
    setChat([])
    localStorage.removeItem(CHAT_STORE)
  }

  // ---------- No key: copy to any AI app ----------
  if (!hasKey) {
    return (
      <div className="screen">
        <BackHeader title="AI coach" to="/you" />
        <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
          <Card>
            <div className="p-4 flex flex-col gap-3">
              <div className="text-[17px] leading-[24px] font-semibold">Ask any AI app</div>
              <div className="text-[15px] leading-[21px] text-muted">
                We put your goal, body stats and recent workouts into one message. Send it to Claude, ChatGPT or any AI app.
              </div>
              <textarea
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={DEFAULT_QUESTION}
                className="w-full px-4 py-3 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none border border-line-strong resize-none"
              />
              <Button onClick={() => copyForAI(text)}>
                <Icon name="copy" size={22} /> Send to AI app
              </Button>
              {copied && <div className="text-[15px] font-semibold text-up">{copied}</div>}
            </div>
          </Card>
          <PasteAnswer />
          <Notice tone="muted">
            Want answers right here? Add your own Claude API key in{' '}
            <Link to="/settings" className="text-ink underline underline-offset-4">
              Settings
            </Link>
            .
          </Notice>
        </main>
      </div>
    )
  }

  // ---------- Key: chat in the app ----------
  return (
    <div className="screen">
      <BackHeader title="AI coach" to="/you" sub={chat.length > 0 && !busy ? <button type="button" onClick={clear} className="text-base font-semibold text-muted">Clear</button> : undefined} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3">
        {chat.length === 0 && (
          <>
            <div className="text-[15px] leading-[21px] text-muted">The coach sees your goal, body stats and last workouts. Ask anything.</div>
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" onClick={() => send(s)} disabled={!online} className="text-left py-3 px-4 rounded-[14px] bg-surface border border-line text-[16px] leading-[22px] font-semibold text-ink-soft active:opacity-80 disabled:opacity-50">
                {s}
              </button>
            ))}
          </>
        )}
        {chat.map((m, i) => {
          const streaming = busy && i === chat.length - 1
          const parsed = m.role === 'assistant' && !streaming ? parseActions(m.content) : null
          const text = m.role === 'assistant' ? visibleText(m.content, streaming) : m.content
          return (
            <div key={i} className={cx('flex flex-col gap-2', m.role === 'user' ? 'items-end' : 'items-start')}>
              <div
                className={cx(
                  'max-w-[88%] py-2.5 px-3.5 rounded-[18px] text-[16px] leading-[23px] whitespace-pre-wrap break-words',
                  m.role === 'user' ? 'bg-control text-ink' : 'bg-surface border border-line text-ink-soft',
                )}
              >
                {text || (streaming ? <span className="text-muted">Thinking…</span> : '')}
              </div>
              {parsed && parsed.actions.length > 0 && (
                <div className="w-full">
                  <AiActionsReview actions={parsed.actions} skipped={parsed.skipped} />
                </div>
              )}
            </div>
          )
        })}
        {error && <div className="text-[15px] leading-[21px] font-semibold text-drop">{error}</div>}
        {copied && <div className="text-[15px] font-semibold text-up">{copied}</div>}
        <div ref={bottom} />
      </main>
      <footer className="flex-none pt-2 px-4 pb-safe flex flex-col gap-2">
        {!online && <div className="text-[15px] font-semibold text-drop">You’re offline. The coach needs internet.</div>}
        <div className="flex gap-2 items-end">
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ask the coach…"
            className="flex-1 min-h-[52px] max-h-32 px-4 py-3 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none border border-line-strong resize-none"
          />
          {busy ? (
            <Button variant="secondary" onClick={() => abort.current?.abort()} className="min-h-[52px] w-[72px] px-0">
              Stop
            </Button>
          ) : (
            <Button aria-label="Send" onClick={() => send(text)} disabled={!online || !text.trim()} className="min-h-[52px] w-[56px] px-0">
              <Icon name="send" stroke={3} />
            </Button>
          )}
        </div>
        <button
          type="button"
          onClick={async () => {
            const last = [...chat].reverse().find((m) => m.role === 'user')?.content ?? text
            setCopied((await copyText(await buildCopyPrompt(last))) ? 'Copied. Paste it into any AI app.' : 'Couldn’t copy.')
          }}
          className="self-center min-h-11 text-[15px] font-semibold text-muted flex items-center gap-1.5"
        >
          <Icon name="copy" size={18} /> Copy for another AI app
        </button>
      </footer>
    </div>
  )
}
