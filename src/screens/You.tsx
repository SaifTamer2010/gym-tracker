import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { bmi, bodyEntries, CHECK_IN_DAYS, daysSince, getGoal, getSex, GOAL_LABEL, inbodyParts, saveSex } from '../logic/body'
import { formatDate } from '../logic/dates'
import { fmtKg } from '../logic/progression'
import { weeklyMuscles } from '../logic/muscles'
import { WeeklyMuscleMultiples } from '../components/MuscleCharts'
import { ButtonLink, Card, Icon, RowLink, SectionLabel, Segmented, TabBar, TabHeader, cx } from '../components/ui'

async function load() {
  const [goal, body, sex, weeks] = await Promise.all([getGoal(), bodyEntries(), getSex(), weeklyMuscles(8)])
  return { goal, body, sex, weeks }
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex-1 min-w-0 py-3 px-3.5 rounded-[14px] bg-raised">
      <div className="text-sm font-semibold text-muted">{label}</div>
      <div className="mt-0.5 text-[26px] leading-8 font-extrabold tracking-[-0.6px]">
        {value}
        {unit && <span className="ml-1 text-base font-semibold text-muted">{unit}</span>}
      </div>
    </div>
  )
}

export default function You() {
  const data = useLiveQuery(load, [])
  const last = data?.body[0]
  const prev = data?.body[1]
  const due = last ? Math.max(0, CHECK_IN_DAYS - daysSince(last.date)) : 0

  return (
    <div className="screen">
      <TabHeader title="You" />
      <main className="scroll px-4 pt-2 pb-4 flex flex-col gap-3.5">
        {data && (
          <>
            <SectionLabel>Sex</SectionLabel>
            <Segmented
              value={data.sex ?? ''}
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
              onChange={(v) => v && saveSex(v)}
            />

            <SectionLabel className="mt-2">Goal</SectionLabel>
            <Card>
              {data.goal ? (
                <RowLink
                  to="/you/goal"
                  last
                  title={`${GOAL_LABEL[data.goal.kind]}${data.goal.targetKg ? ` · ${data.goal.targetKg} kg` : ''}`}
                  sub={data.goal.note || 'Tap to change'}
                />
              ) : (
                <RowLink to="/you/goal" last title="Set your goal" sub="Lose fat, build muscle, get stronger…" />
              )}
            </Card>

            <SectionLabel className="mt-2">Body</SectionLabel>
            {last ? (
              <Card>
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex gap-2.5">
                    <Stat label="Weight" value={fmtKg(last.weightKg)} unit="kg" />
                    <Stat label="Height" value={last.heightCm ? String(last.heightCm) : '–'} unit={last.heightCm ? 'cm' : undefined} />
                    <Stat label="BMI" value={bmi(last) ? String(bmi(last)) : '–'} />
                  </div>
                  {inbodyParts(last).length > 0 && <div className="text-[15px] leading-[21px] text-ink-soft">InBody: {inbodyParts(last).join(' · ')}</div>}
                  <div className="text-[15px] text-muted">
                    {formatDate(last.date)}
                    {prev && (
                      <>
                        {' · '}
                        <span className={cx(last.weightKg < prev.weightKg ? 'text-up' : last.weightKg > prev.weightKg ? 'text-drop' : '')}>
                          {last.weightKg === prev.weightKg ? 'same as last time' : `${last.weightKg > prev.weightKg ? '+' : ''}${fmtKg(last.weightKg - prev.weightKg)} kg since last time`}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[15px] text-muted">{due === 0 ? 'Check-in due now' : `Next check-in in ${due} day${due > 1 ? 's' : ''}`}</div>
                  <ButtonLink to="/you/checkin" variant={due === 0 ? 'primary' : 'secondary'}>
                    <Icon name="scale" size={22} /> Add check-in
                  </ButtonLink>
                </div>
              </Card>
            ) : (
              <Card>
                <div className="p-4 flex flex-col gap-3">
                  <div className="text-[15px] leading-[21px] text-muted">Log your weight and height once a month. Add InBody results too if you have them.</div>
                  <ButtonLink to="/you/checkin">
                    <Icon name="scale" size={22} /> First check-in
                  </ButtonLink>
                </div>
              </Card>
            )}

            <SectionLabel className="mt-2">Sets per muscle, last 8 weeks</SectionLabel>
            <div className="-mt-2 text-sm text-muted">Estimated from your logged sets. Tap a bar to see that week.</div>
            <WeeklyMuscleMultiples rows={data.weeks} />

            <SectionLabel className="mt-2">AI coach</SectionLabel>
            <Card>
              <Link to="/coach" className="w-full min-h-[72px] py-2.5 pr-3.5 pl-4 flex items-center gap-3 text-ink no-underline">
                <Icon name="spark" className="text-accent" />
                <div className="flex-1 min-w-0">
                  <div className="text-[17px] leading-[23px] font-semibold">Ask the coach</div>
                  <div className="mt-0.5 text-sm leading-[19px] text-muted">Uses your goal, body stats and recent workouts</div>
                </div>
                <Icon name="chevron" size={20} className="text-muted" />
              </Link>
            </Card>

            {data.body.length > 0 && (
              <>
                <SectionLabel className="mt-2">Check-ins</SectionLabel>
                <Card>
                  {data.body.map((e, i) => (
                    <RowLink
                      key={e.id}
                      to={`/you/checkin/${e.id}`}
                      last={i === data.body.length - 1}
                      title={`${fmtKg(e.weightKg)} kg`}
                      sub={[formatDate(e.date), ...inbodyParts(e).slice(0, 2)].join(' · ')}
                    />
                  ))}
                </Card>
              </>
            )}
          </>
        )}
      </main>
      <TabBar />
    </div>
  )
}
