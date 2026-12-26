import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { getActiveProgram } from '../logic/rotation'
import { createProgram, deleteProgram, listPrograms, MAX_PROGRAMS, renameProgram, setActiveProgram } from '../logic/programs'
import { BackHeader, Button, Card, Icon, Notice, SectionLabel, Segmented, cx } from '../components/ui'

export default function Programs() {
  const navigate = useNavigate()
  const data = useLiveQuery(async () => ({ programs: await listPrograms(), active: await getActiveProgram() }), [])
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [copy, setCopy] = useState<'empty' | 'copy'>('empty')
  const [error, setError] = useState('')

  if (!data) return <div className="screen" />
  const { programs, active } = data
  const full = programs.length >= MAX_PROGRAMS

  async function choose(id: number) {
    await setActiveProgram(id)
    navigate('/program')
  }

  async function create() {
    const n = name.trim()
    if (!n) return setError('Give it a name.')
    try {
      await createProgram(n, copy === 'copy' && active ? active.id : null)
      navigate('/program')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function rename(id: number, current: string) {
    const n = prompt('Rename program', current)?.trim()
    if (n && n !== current) await renameProgram(id, n)
  }

  async function remove(id: number) {
    const p = programs.find((x) => x.id === id)
    if (!p || !confirm(`Delete “${p.name}”? Its days and exercises go away. Past workouts stay in History.`)) return
    try {
      await deleteProgram(p)
    } catch (e) {
      alert((e as Error).message)
    }
  }

  return (
    <div className="screen">
      <BackHeader title="Programs" sub={`${programs.length}/${MAX_PROGRAMS}`} to="/program" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <div className="text-[15px] leading-[21px] text-muted">Tap a program to train with it. Your next workout comes from the active one.</div>
        <Card>
          {programs.map((p, i) => {
            const isActive = p.id === active?.id
            return (
              <div key={p.id} className={cx('flex items-center', i < programs.length - 1 && 'border-b border-line')}>
                <button type="button" onClick={() => choose(p.id)} className="flex-1 min-w-0 min-h-[66px] py-2.5 pl-4 flex items-center gap-3 text-left">
                  <span className={cx('flex-none w-7 h-7 rounded-full flex items-center justify-center', isActive ? 'bg-accent text-on-accent' : 'border-2 border-ring')}>
                    {isActive && <Icon name="check" size={18} stroke={3} />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[17px] font-semibold truncate">{p.name}</span>
                    <span className="block text-sm text-muted">
                      {p.dayIds.length} day{p.dayIds.length === 1 ? '' : 's'}
                      {isActive ? ' · active' : ''}
                    </span>
                  </span>
                </button>
                <button type="button" onClick={() => rename(p.id, p.name)} className="flex-none h-[66px] px-3 text-[15px] font-semibold text-muted">
                  Rename
                </button>
                {programs.length > 1 && (
                  <button type="button" aria-label={`Delete ${p.name}`} onClick={() => remove(p.id)} className="flex-none w-12 h-[66px] flex items-center justify-center text-drop">
                    <Icon name="trash" size={20} />
                  </button>
                )}
              </div>
            )
          })}
        </Card>

        {creating ? (
          <>
            <SectionLabel className="mt-2">New program</SectionLabel>
            <Card>
              <div className="p-4 flex flex-col gap-3">
                <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
                  Name
                  <input
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      setError('')
                    }}
                    placeholder="Push Pull Legs, Summer cut…"
                    className="w-full h-[58px] px-4 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none border border-line-strong"
                  />
                </label>
                <Segmented
                  value={copy}
                  onChange={setCopy}
                  options={[
                    { value: 'empty', label: 'Start empty' },
                    { value: 'copy', label: 'Copy current' },
                  ]}
                />
                {copy === 'copy' && active && <div className="text-sm text-muted">Copies the days and exercises of “{active.name}”.</div>}
                {error && <div className="text-[15px] font-semibold text-drop">{error}</div>}
                <div className="flex gap-2">
                  <Button onClick={create} className="flex-1">
                    Create
                  </Button>
                  <Button variant="ghost" onClick={() => setCreating(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Card>
          </>
        ) : full ? (
          <Notice tone="muted">You have {MAX_PROGRAMS} programs, the most you can have. Delete one to make a new one.</Notice>
        ) : (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={22} /> New program
          </Button>
        )}
      </main>
    </div>
  )
}
