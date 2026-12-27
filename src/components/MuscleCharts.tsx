import { useState } from 'react'
import { MUSCLE_GROUPS, type GroupTotal, type MuscleGroup, type WeekRow } from '../logic/muscles'
import { cx } from './ui'

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/** Horizontal bars: estimated sets per muscle for one workout. One series, so no legend. */
export function DayMuscleBars({ totals, max = 8 }: { totals: GroupTotal[]; max?: number }) {
  const shown = totals.slice(0, max)
  const top = Math.max(...shown.map((t) => t.sets), 1)
  return (
    <div role="list" className="flex flex-col gap-[7px]">
      {shown.map((t) => (
        <div key={t.group} role="listitem" aria-label={`${t.group}: about ${fmt(t.sets)} sets`} className="flex items-center gap-2.5">
          <span className="flex-none w-[92px] text-[14px] leading-5 font-semibold text-ink-soft truncate">{t.group}</span>
          <span className="flex-1 min-w-0 flex items-center gap-2">
            <span className="h-3.5 rounded-r bg-accent" style={{ width: `${Math.max(3, (t.sets / top) * 100)}%`, maxWidth: 'calc(100% - 36px)' }} />
            <span className="flex-none text-[13px] font-bold text-ink-soft tabular-nums">{fmt(t.sets)}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

const weekLabel = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number)
  return `${d}/${m}`
}

/** One small column chart per muscle group, weekly estimated sets. Tap a column to read it. */
export function WeeklyMuscleMultiples({ rows }: { rows: WeekRow[] }) {
  const [table, setTable] = useState(false)
  const groups = MUSCLE_GROUPS.filter((g) => rows.some((r) => (r.byGroup[g] ?? 0) > 0))
  // Shared scale across all panels so heights compare between muscles.
  const top = Math.max(1, ...rows.flatMap((r) => groups.map((g) => r.byGroup[g] ?? 0)))

  if (!groups.length) return <div className="text-[15px] leading-[21px] text-muted">Log a few workouts and your weekly sets per muscle show up here.</div>

  return (
    <div className="flex flex-col gap-2.5">
      {table ? (
        <div className="overflow-x-auto rounded-[14px] border border-line">
          <table className="w-full text-[13px] tabular-nums">
            <thead>
              <tr className="text-muted">
                <th className="text-left font-semibold py-2 px-2.5">Muscle</th>
                {rows.map((r) => (
                  <th key={r.weekStart} className="font-semibold py-2 px-1.5 text-right">
                    {weekLabel(r.weekStart)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g} className="border-t border-line text-ink-soft">
                  <td className="py-1.5 px-2.5 font-semibold whitespace-nowrap">{g}</td>
                  {rows.map((r) => (
                    <td key={r.weekStart} className="py-1.5 px-1.5 text-right">
                      {fmt(r.byGroup[g] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          {groups.map((g) => (
            <MusclePanel key={g} group={g} rows={rows} top={top} />
          ))}
        </div>
      )}
      <button type="button" onClick={() => setTable(!table)} className="self-start min-h-11 text-[15px] font-semibold text-muted underline underline-offset-4">
        {table ? 'Show charts' : 'Show as table'}
      </button>
    </div>
  )
}

function MusclePanel({ group, rows, top }: { group: MuscleGroup; rows: WeekRow[]; top: number }) {
  const last = rows.length - 1
  const [sel, setSel] = useState(last)
  const values = rows.map((r) => r.byGroup[group] ?? 0)
  const H = 56
  return (
    <div className="rounded-[14px] bg-surface border border-line p-3">
      <div className="flex items-baseline justify-between gap-1">
        <span className="text-[14px] font-bold text-ink truncate">{group}</span>
        <span className="text-[13px] font-bold text-ink-soft tabular-nums">{fmt(values[sel])}</span>
      </div>
      <div className="text-[11px] leading-4 text-muted">{sel === last ? 'this week' : `week of ${weekLabel(rows[sel].weekStart)}`}</div>
      <div className="mt-2 flex items-end gap-[2px] border-b border-line" style={{ height: H }}>
        {values.map((v, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${group}, week of ${weekLabel(rows[i].weekStart)}: ${fmt(v)} sets`}
            onClick={() => setSel(i)}
            className="flex-1 h-full flex items-end justify-center"
          >
            <span
              className={cx('block w-full max-w-[14px] rounded-t-[4px]', i === last ? 'bg-accent' : i === sel ? 'bg-accent/80' : 'bg-accent/45')}
              style={{ height: v > 0 ? `${Math.max(6, (v / top) * 100)}%` : 0 }}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
