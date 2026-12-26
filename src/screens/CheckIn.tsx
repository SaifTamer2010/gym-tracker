import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { db, type BodyEntry } from '../db/schema'
import { clearCheckInSnooze } from '../logic/body'
import { todayISO } from '../logic/dates'
import { BackHeader, Button, Card, Footer, SectionLabel, Toggle, cx } from '../components/ui'

const inputCls = 'w-full h-[58px] px-4 rounded-[14px] bg-bg text-ink text-[17px] font-medium outline-none border border-line-strong'

type Field = 'weightKg' | 'heightCm' | 'fatPct' | 'muscleKg' | 'waterPct' | 'boneKg' | 'visceral' | 'bmr'
type Form = Record<Field, string> & { date: string }

const INBODY: { key: Field; label: string; unit: string }[] = [
  { key: 'fatPct', label: 'Body fat', unit: '%' },
  { key: 'muscleKg', label: 'Skeletal muscle', unit: 'kg' },
  { key: 'waterPct', label: 'Body water', unit: '%' },
  { key: 'boneKg', label: 'Bone mass', unit: 'kg' },
  { key: 'visceral', label: 'Visceral fat level', unit: '' },
  { key: 'bmr', label: 'BMR', unit: 'kcal' },
]

const empty: Form = { date: todayISO(), weightKg: '', heightCm: '', fatPct: '', muscleKg: '', waterPct: '', boneKg: '', visceral: '', bmr: '' }

function num(v: string) {
  const n = parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

const str = (v: number | null | undefined) => (v == null ? '' : String(v))

function NumField({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
      {label}
      <div className="relative">
        <input type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, unit && 'pr-16')} />
        {unit && <span className="absolute right-4 top-1/2 -translate-y-1/2 text-base text-muted">{unit}</span>}
      </div>
    </label>
  )
}

export default function CheckIn() {
  const { entryId } = useParams()
  const editId = entryId ? Number(entryId) : null
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>(empty)
  const [inbody, setInbody] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    ;(async () => {
      if (editId) {
        const e = await db.body.get(editId)
        if (!e) return navigate('/you', { replace: true })
        setForm({
          date: e.date,
          weightKg: str(e.weightKg),
          heightCm: str(e.heightCm),
          fatPct: str(e.fatPct),
          muscleKg: str(e.muscleKg),
          waterPct: str(e.waterPct),
          boneKg: str(e.boneKg),
          visceral: str(e.visceral),
          bmr: str(e.bmr),
        })
        setInbody(INBODY.some((f) => e[f.key] != null))
      } else {
        // Height rarely changes: carry it over from the last check-in.
        const last = await db.body.orderBy('date').last()
        if (last?.heightCm) setForm((f) => ({ ...f, heightCm: String(last.heightCm) }))
      }
    })()
  }, [editId, navigate])

  const set = (k: keyof Form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }))
    setError('')
  }

  async function save() {
    const weightKg = num(form.weightKg)
    const heightCm = num(form.heightCm)
    if (!weightKg || weightKg < 25 || weightKg > 300) return setError('Enter your weight in kg.')
    if (heightCm != null && (heightCm < 100 || heightCm > 250)) return setError('Enter your height in cm, like 178.')
    const entry: Omit<BodyEntry, 'id'> = {
      date: form.date || todayISO(),
      weightKg,
      heightCm,
      ...Object.fromEntries(INBODY.map((f) => [f.key, inbody ? num(form[f.key]) : null])),
    }
    if (editId) await db.body.update(editId, entry)
    else {
      await db.body.add(entry as BodyEntry)
      await clearCheckInSnooze()
    }
    navigate('/you', { replace: true })
  }

  async function remove() {
    if (!editId || !confirm('Delete this check-in?')) return
    await db.body.delete(editId)
    navigate('/you', { replace: true })
  }

  return (
    <div className="screen">
      <BackHeader title={editId ? 'Edit check-in' : 'Monthly check-in'} to="/you" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        <Card>
          <div className="p-4 flex flex-col gap-3">
            <NumField label="Weight" unit="kg" value={form.weightKg} onChange={set('weightKg')} />
            <NumField label="Height" unit="cm" value={form.heightCm} onChange={set('heightCm')} />
            <label className="flex flex-col gap-2 text-[15px] font-semibold text-muted">
              Date
              <input type="date" value={form.date} max={todayISO()} onChange={(e) => set('date')(e.target.value)} className={inputCls} />
            </label>
          </div>
        </Card>

        <Card>
          <div className="pl-4 pr-1 min-h-[60px] flex items-center">
            <div className="flex-1">
              <div className="text-[17px] font-semibold">InBody results</div>
              <div className="text-sm text-muted">Optional. Fill in what your scan shows.</div>
            </div>
            <Toggle on={inbody} onChange={setInbody} label="InBody results" />
          </div>
        </Card>

        {inbody && (
          <>
            <SectionLabel>InBody</SectionLabel>
            <Card>
              <div className="p-4 flex flex-col gap-3">
                {INBODY.map((f) => (
                  <NumField key={f.key} label={f.label} unit={f.unit} value={form[f.key]} onChange={set(f.key)} />
                ))}
              </div>
            </Card>
          </>
        )}

        {error && <div className="text-[15px] font-semibold text-drop">{error}</div>}

        {editId && (
          <button type="button" onClick={remove} className="self-start mt-2 text-[15px] font-semibold text-drop underline underline-offset-4">
            Delete this check-in
          </button>
        )}
      </main>
      <Footer>
        <Button onClick={save}>Save</Button>
      </Footer>
    </div>
  )
}
