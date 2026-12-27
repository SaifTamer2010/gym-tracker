import { useEffect, useState } from 'react'
import { applyAction, resolveActions, type AiAction, type ResolvedAction } from '../logic/aiActions'
import { Button, Icon, cx } from './ui'

type Status = 'pending' | 'done' | 'skipped' | 'error'
const STORE = 'coach:applied'

/** Small stable key for one set of actions, so accepted/skipped survives reloads. */
function keyFor(actions: AiAction[]) {
  const s = JSON.stringify(actions)
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return String(h)
}

function loadStatus(key: string, n: number): Status[] {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    if (Array.isArray(all[key]) && all[key].length === n) return all[key]
  } catch {
    /* ignore */
  }
  return Array(n).fill('pending')
}

function saveStatus(key: string, st: Status[]) {
  try {
    const all = JSON.parse(localStorage.getItem(STORE) ?? '{}')
    all[key] = st
    localStorage.setItem(STORE, JSON.stringify(all))
  } catch {
    /* ignore */
  }
}

const TYPE_LABEL: Record<AiAction['type'], string> = { note: 'Note', plan: 'Sets / reps / rest', weight: 'Weight' }

export default function AiActionsReview({ actions, skipped = 0 }: { actions: AiAction[]; skipped?: number }) {
  const key = keyFor(actions)
  const [items, setItems] = useState<ResolvedAction[] | null>(null)
  const [status, setStatus] = useState<Status[]>(() => loadStatus(key, actions.length))

  useEffect(() => {
    resolveActions(actions).then(setItems)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  function set(i: number, s: Status) {
    setStatus((prev) => {
      const next = prev.slice()
      next[i] = s
      saveStatus(key, next)
      return next
    })
  }

  async function accept(i: number) {
    try {
      await applyAction(actions[i])
      set(i, 'done')
    } catch {
      set(i, 'error')
    }
  }

  async function acceptAll() {
    if (!items) return
    for (let i = 0; i < items.length; i++) if (items[i].ok && status[i] === 'pending') await accept(i)
  }

  if (!items) return null
  const open = items.filter((it, i) => it.ok && status[i] === 'pending').length

  return (
    <div className="rounded-[18px] bg-surface border border-line-strong p-3.5 flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <Icon name="spark" size={20} className="text-accent" />
        <span className="flex-1 text-[16px] font-bold">Changes from the coach</span>
        {open > 1 && (
          <button type="button" onClick={acceptAll} className="min-h-10 px-2 text-[15px] font-semibold text-ink underline underline-offset-4">
            Accept all
          </button>
        )}
      </div>
      {items.map((it, i) => (
        <div key={i} className="rounded-[14px] bg-raised p-3 flex flex-col gap-2">
          <div>
            <div className="text-xs font-semibold text-muted">{TYPE_LABEL[it.action.type]}</div>
            <div className="text-[16px] font-bold">{it.title}</div>
            {it.detail && <div className="text-[15px] leading-[21px] text-ink-soft">{it.detail}</div>}
            {!it.ok && <div className="text-[14px] font-semibold text-drop">{it.problem}. Can’t apply.</div>}
          </div>
          {it.ok &&
            (status[i] === 'pending' ? (
              <div className="flex gap-2">
                <Button onClick={() => accept(i)} className="flex-1 min-h-11 text-[15px]">
                  Accept
                </Button>
                <Button variant="ghost" onClick={() => set(i, 'skipped')} className="min-h-11 text-[15px]">
                  Skip
                </Button>
              </div>
            ) : (
              <div className={cx('text-[14px] font-bold', status[i] === 'done' ? 'text-up' : status[i] === 'error' ? 'text-drop' : 'text-muted')}>
                {status[i] === 'done' ? '✓ Applied' : status[i] === 'error' ? 'Couldn’t apply' : 'Skipped'}
              </div>
            ))}
        </div>
      ))}
      {skipped > 0 && <div className="text-sm text-muted">{skipped} change{skipped > 1 ? 's' : ''} couldn’t be read and were left out.</div>}
    </div>
  )
}
