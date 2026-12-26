import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type DayExercise, type Exercise } from '../db/schema'
import { BackHeader, Button, ButtonLink, Card, Footer, Icon, SectionLabel, Segmented, Stepper, Toggle } from '../components/ui'

export default function ExerciseSettings() {
  const { dayId, itemId } = useParams()
  const navigate = useNavigate()
  const data = useLiveQuery(async () => {
    const item = await db.dayExercises.get(Number(itemId))
    const ex = item ? await db.exercises.get(item.exerciseId) : undefined
    return { item, ex }
  }, [itemId])
  const [item, setItem] = useState<DayExercise | null>(null)
  const [ex, setEx] = useState<Exercise | null>(null)

  useEffect(() => {
    if (data?.item && data.ex) {
      setItem(data.item)
      setEx(data.ex)
    }
  }, [data?.item?.id, data?.ex?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!item || !ex) return <div className="screen" />
  const back = `/program/day/${dayId}`
  const repStep = ex.timed ? 5 : 1
  const unit = ex.timed ? 'sec' : 'reps'

  async function save() {
    await db.transaction('rw', db.dayExercises, db.exercises, async () => {
      await db.dayExercises.update(item!.id, { sets: item!.sets, repMin: item!.repMin, repMax: item!.repMax, restSec: item!.restSec })
      await db.exercises.update(ex!.id, { weightStep: ex!.weightStep, perHand: ex!.perHand, timed: ex!.timed })
    })
    navigate(back)
  }

  async function remove() {
    if (!confirm(`Remove ${ex!.name} from this day? Its history stays.`)) return
    await db.dayExercises.delete(item!.id)
    navigate(back, { replace: true })
  }

  const setRange = (min: number, max: number) => {
    const repMin = Math.max(1, min)
    setItem({ ...item, repMin, repMax: Math.max(repMin, max) })
  }

  return (
    <div className="screen">
      <BackHeader title={ex.name} to={back} />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <Card>
          <div className="flex items-center gap-3 py-2 pl-4 pr-2">
            <span className="w-24 text-[17px] font-semibold">Sets</span>
            <Stepper size="small" value={item.sets} lessLabel="Less sets" moreLabel="More sets" onDown={() => setItem({ ...item, sets: Math.max(1, item.sets - 1) })} onUp={() => setItem({ ...item, sets: item.sets + 1 })} />
          </div>
          <div className="flex items-center gap-3 py-2 pl-4 pr-2 border-t border-line">
            <span className="w-24 text-[17px] font-semibold">Min {unit}</span>
            <Stepper size="small" value={item.repMin} lessLabel="Lower minimum" moreLabel="Higher minimum" onDown={() => setRange(item.repMin - repStep, item.repMax)} onUp={() => setRange(item.repMin + repStep, item.repMax)} />
          </div>
          <div className="flex items-center gap-3 py-2 pl-4 pr-2 border-t border-line">
            <span className="w-24 text-[17px] font-semibold">Max {unit}</span>
            <Stepper size="small" value={item.repMax} lessLabel="Lower maximum" moreLabel="Higher maximum" onDown={() => setRange(item.repMin, Math.max(item.repMin, item.repMax - repStep))} onUp={() => setRange(item.repMin, item.repMax + repStep)} />
          </div>
        </Card>

        <SectionLabel>Rest</SectionLabel>
        <Segmented
          value={item.restSec}
          onChange={(restSec) => setItem({ ...item, restSec })}
          options={[60, 90, 120, 180].map((s) => ({ value: s, label: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }))}
        />

        <SectionLabel>Weight step</SectionLabel>
        <Segmented
          value={ex.weightStep}
          onChange={(weightStep) => setEx({ ...ex, weightStep })}
          options={[
            { value: 1, label: '1 kg' },
            { value: 2.5, label: '2.5 kg' },
            { value: 5, label: '5 kg' },
          ]}
        />

        <Card>
          <div className="flex items-center pl-4 pr-1 min-h-[66px]">
            <div className="flex-1">
              <div className="text-[17px] font-semibold">Per hand</div>
              <div className="text-sm text-muted">Show weight as kg/hand</div>
            </div>
            <Toggle on={ex.perHand} onChange={(perHand) => setEx({ ...ex, perHand })} label="Per hand" />
          </div>
          <div className="flex items-center pl-4 pr-1 min-h-[66px] border-t border-line">
            <div className="flex-1">
              <div className="text-[17px] font-semibold">Timed</div>
              <div className="text-sm text-muted">Log seconds instead of reps</div>
            </div>
            <Toggle on={ex.timed} onChange={(timed) => setEx({ ...ex, timed })} label="Timed" />
          </div>
        </Card>
        <div className="text-sm text-muted -mt-1.5">Weight step, per hand and timed apply on every day that uses {ex.name}.</div>

        <div className="flex gap-2">
          <ButtonLink to={`/program/day/${dayId}/pick?swap=${item.id}`} variant="ghost" className="flex-1 min-h-[52px]">
            <Icon name="swap" size={20} /> Swap
          </ButtonLink>
          <Button variant="ghost" onClick={remove} className="flex-1 min-h-[52px] !text-drop">
            <Icon name="trash" size={20} /> Remove
          </Button>
        </div>
      </main>
      <Footer>
        <Button onClick={save}>Save</Button>
      </Footer>
    </div>
  )
}
