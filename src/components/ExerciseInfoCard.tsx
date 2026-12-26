import { CATEGORY_LABEL, ESTIMATE_NOTE, getExerciseInfo } from '../data/exerciseInfo'
import { getPictures, LICENSE_URL } from '../data/exercisePictures'
import { Card } from './ui'

function Pictures({ name }: { name: string }) {
  const pics = getPictures(name)
  if (!pics.length) return null
  const credits = [...new Set(pics.map((p) => `${p.author}|${p.license}|${p.via}`))].map((c) => c.split('|') as [string, keyof typeof LICENSE_URL, string])
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-2">
        {pics.map((p, i) => (
          <img
            key={p.src}
            src={p.src}
            alt={`${name}, ${pics.length > 1 ? (i === 0 ? 'start' : 'end') : 'how to do it'}`}
            loading="lazy"
            className="flex-1 min-w-0 h-44 object-contain rounded-[14px] bg-white p-2"
          />
        ))}
      </div>
      <div className="text-xs leading-4 text-faint">
        Picture{pics.length > 1 ? 's' : ''}:{' '}
        {credits.map(([author, license, via], i) => (
          <span key={author + license}>
            {i > 0 && '; '}
            {author} via {via},{' '}
            <a href={LICENSE_URL[license]} target="_blank" rel="noreferrer" className="underline">
              {license}
            </a>
          </span>
        ))}
        {pics.some((p) => p.ai) && ', AI-drawn'}, resized
      </div>
    </div>
  )
}

const pct = (min: number, max: number) => (min === max ? `${min}%` : `${min}–${max}%`)

export default function ExerciseInfoCard({ name }: { name: string }) {
  const info = getExerciseInfo(name)
  if (!info) {
    return (
      <Card>
        <div className="p-4 text-[15px] leading-[21px] text-muted">No description for this exercise yet.</div>
      </Card>
    )
  }
  return (
    <Card>
      <div className="p-4 flex flex-col gap-3">
        <div className="flex gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-control text-sm font-bold text-ink-soft">{CATEGORY_LABEL[info.category]}</span>
          {info.compound && <span className="px-2.5 py-1 rounded-lg bg-up-bg border border-up-line text-sm font-bold text-up">Compound</span>}
        </div>
        <Pictures name={name} />
        <p className="m-0 text-[16px] leading-[23px] text-ink-soft">{info.description}</p>
        <div className="flex flex-col gap-2.5 mt-1">
          <div className="text-[15px] font-semibold text-muted">Muscles worked (estimate)</div>
          {info.muscles.map(([muscle, min, max], i) => (
            <div key={muscle}>
              <div className="flex justify-between text-[15px] leading-5">
                <span className={i === 0 ? 'font-bold text-ink' : 'font-semibold text-ink-soft'}>{muscle}</span>
                <span className="font-bold text-ink-soft">{pct(min, max)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-raised overflow-hidden">
                <div className={i === 0 ? 'h-full bg-accent' : 'h-full bg-ring'} style={{ width: `${(min + max) / 2}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="text-sm leading-5 text-muted">{ESTIMATE_NOTE}</div>
      </div>
    </Card>
  )
}
