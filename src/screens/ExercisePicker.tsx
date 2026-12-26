import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Equipment } from '../db/schema'
import { defaultStep } from '../db/seed'
import { BackHeader, Button, Card, Footer, Icon, SectionLabel, Segmented, cx } from '../components/ui'
import { CATEGORIES, getExerciseInfo, type Category } from '../data/exerciseInfo'

type Filter = 'all' | Category | 'compound' | 'other'

export default function ExercisePicker() {
  const dayId = Number(useParams().dayId)
  const swapId = Number(useSearchParams()[0].get('swap')) || null
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [equipment, setEquipment] = useState<Equipment>('machine')
  const [filter, setFilter] = useState<Filter>('all')

  const data = useLiveQuery(async () => {
    const exercises = await db.exercises.orderBy('name').toArray()
    const inDay = await db.dayExercises.where('dayId').equals(dayId).toArray()
    const swap = swapId ? await db.dayExercises.get(swapId) : undefined
    const swapName = swap ? (await db.exercises.get(swap.exerciseId))?.name : undefined
    return { exercises, inDay, swap, swapName }
  }, [dayId, swapId])

  if (!data) return <div className="screen" />
  const used = new Set(data.inDay.map((d) => d.exerciseId))
  const search = data.exercises.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))
  const hasOther = data.exercises.some((e) => !getExerciseInfo(e.name))
  const list = search.filter((e) => {
    const info = getExerciseInfo(e.name)
    if (filter === 'all') return true
    if (filter === 'other') return !info
    if (filter === 'compound') return !!info?.compound
    return info?.category === filter
  })
  // Compound tab: still grouped by the main muscle.
  const groups =
    filter === 'compound'
      ? CATEGORIES.map((c) => ({ label: c.label, items: list.filter((e) => getExerciseInfo(e.name)?.category === c.id) })).filter((g) => g.items.length)
      : [{ label: '', items: list }]
  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    ...CATEGORIES,
    { id: 'compound', label: 'Compound' },
    ...(hasOther ? [{ id: 'other' as const, label: 'Other' }] : []),
  ]
  const back = data.swap ? `/program/day/${dayId}/item/${data.swap.id}` : `/program/day/${dayId}`

  async function pick(exerciseId: number) {
    if (data!.swap) {
      await db.dayExercises.update(data!.swap.id, { exerciseId })
      navigate(`/program/day/${dayId}`, { replace: true })
      return
    }
    const order = data!.inDay.length
    const id = (await db.dayExercises.add({ dayId, exerciseId, order, sets: 3, repMin: 8, repMax: 12, restSec: 90 } as never)) as number
    navigate(`/program/day/${dayId}/item/${id}`, { replace: true })
  }

  async function create() {
    const name = q.trim().replace(/\s+/g, ' ')
    if (!name) return
    const existing = data!.exercises.find((e) => e.name.toLowerCase() === name.toLowerCase())
    if (existing) return pick(existing.id)
    const id = (await db.exercises.add({
      name,
      equipment,
      weightStep: defaultStep(equipment),
      perHand: equipment === 'dumbbell',
      timed: false,
      userNote: '',
    } as never)) as number
    await pick(id)
  }

  return (
    <div className="screen">
      <BackHeader title={data.swapName ? `Swap ${data.swapName}` : 'Add exercise'} icon="close" to={back} />
      <div className="flex-none px-4 pb-2">
        <label className="relative block">
          <span className="absolute left-4 top-[17px] text-muted">
            <Icon name="search" size={22} />
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={creating ? 'New exercise name' : 'Search exercises'}
            autoCorrect="off"
            className="w-full h-14 pl-12 pr-4 rounded-[14px] border border-line-strong bg-surface text-ink text-[17px] font-medium outline-none focus:border-ink-soft"
          />
        </label>
      </div>
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {creating ? (
          <>
            <div className="text-[15px] font-semibold text-muted">Equipment</div>
            <Segmented
              value={equipment}
              onChange={setEquipment}
              options={[
                { value: 'dumbbell', label: 'DB' },
                { value: 'machine', label: 'Machine' },
                { value: 'cable', label: 'Cable' },
                { value: 'bodyweight', label: 'Body' },
              ]}
            />
          </>
        ) : (
          <>
            <div className="flex-none -mx-4 px-4 flex gap-2 overflow-x-auto [scrollbar-width:none]">
              {chips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={filter === c.id}
                  onClick={() => setFilter(c.id)}
                  className={cx('flex-none h-10 px-4 rounded-full text-[15px] font-bold', filter === c.id ? 'bg-accent text-on-accent' : 'bg-surface border border-line text-ink-soft')}
                >
                  {c.label}
                </button>
              ))}
            </div>
            {groups.map((g) => (
              <div key={g.label} className="flex flex-col gap-2">
                {g.label && <SectionLabel>{g.label}</SectionLabel>}
                <Card>
                  {g.items.map((e, i) => (
                    <div key={e.id} className={cx('flex items-center', i < g.items.length - 1 && 'border-b border-line')}>
                      <button type="button" onClick={() => pick(e.id)} className="flex-1 min-w-0 min-h-[60px] py-2.5 pl-4 flex items-center gap-3 text-left">
                        <span className="flex-1 text-[17px] font-semibold">{e.name}</span>
                        {used.has(e.id) && <span className="text-sm text-muted">in this day</span>}
                      </button>
                      <Link to={`/exercise/${e.id}`} aria-label={`About ${e.name}`} className="flex-none w-14 h-[60px] flex items-center justify-center text-muted">
                        <Icon name="info" size={22} />
                      </Link>
                    </div>
                  ))}
                </Card>
              </div>
            ))}
            {list.length === 0 && (
              <Card>
                <div className="p-4 text-muted">No match. Create it below.</div>
              </Card>
            )}
          </>
        )}
      </main>
      <Footer>
        {creating ? (
          <Button onClick={create} disabled={!q.trim()}>
            Create “{q.trim() || '…'}”
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setCreating(true)}>
            Create a new exercise
          </Button>
        )}
      </Footer>
    </div>
  )
}
