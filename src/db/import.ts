import Papa from 'papaparse'
import { db, setMeta, type Equipment } from './schema'
import { parseSheetDate } from '../logic/dates'
import { defaultStep } from './seed'

export interface SheetRow {
  date: string
  dayName: string
  exercise: string
  kg: number | null
  values: number[]
  notes: string
  trainerNotes: string
}

export interface ParseResult {
  rows: SheetRow[]
  /** Rows left out because the date or exercise was missing or unreadable. */
  skipped: number
}

// ---------- Link → CSV ----------

export type LinkCheck = { ok: true; urls: string[] } | { ok: false; message: string }

/** Turns a pasted Google Sheets link into CSV download URLs to try in order. */
export function sheetCsvUrls(link: string): LinkCheck {
  const raw = link.trim()
  if (!raw) return { ok: false, message: 'Paste the link to your sheet.' }
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { ok: false, message: 'That doesn’t look like a link. Copy it again from Google Sheets.' }
  }
  if (url.hostname === 'drive.google.com') {
    return { ok: false, message: 'This is a Drive folder, not a sheet. Open the sheet itself and copy its link.' }
  }
  if (url.hostname !== 'docs.google.com' || !url.pathname.startsWith('/spreadsheets/')) {
    return { ok: false, message: 'This isn’t a Google Sheets link. It should start with docs.google.com/spreadsheets.' }
  }
  const gid = url.searchParams.get('gid') ?? /gid=(\d+)/.exec(url.hash)?.[1] ?? null

  // Published to the web: /spreadsheets/d/e/<id>/pub…
  const pub = /^\/spreadsheets\/d\/e\/([^/]+)/.exec(url.pathname)
  if (pub) {
    const u = new URL(`https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub`)
    u.searchParams.set('output', 'csv')
    if (gid) {
      u.searchParams.set('gid', gid)
      u.searchParams.set('single', 'true')
    }
    return { ok: true, urls: [u.toString()] }
  }

  // Shared with "Anyone with the link": /spreadsheets/d/<id>/edit…
  const shared = /^\/spreadsheets\/d\/([^/]+)/.exec(url.pathname)
  if (!shared) return { ok: false, message: 'Couldn’t find the sheet id in this link.' }
  const id = shared[1]
  const tab = gid ? `gid=${gid}` : 'sheet=Log'
  return {
    ok: true,
    urls: [
      `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid ? `&gid=${gid}` : ''}`,
      `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&${tab}`,
      ...(gid ? [] : [`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv`]),
    ],
  }
}

export class SheetError extends Error {
  constructor(
    public kind: 'private' | 'network' | 'format',
    message: string,
  ) {
    super(message)
  }
}

/** Downloads the sheet as CSV text, trying each URL until one works. */
export async function fetchSheet(link: string, signal?: AbortSignal): Promise<string> {
  const check = sheetCsvUrls(link)
  if (!check.ok) throw new SheetError('format', check.message)
  let sawPrivate = false
  for (const u of check.urls) {
    try {
      const res = await fetch(u, { signal, redirect: 'follow', cache: 'no-store' })
      if (!res.ok) {
        if (res.status === 401 || res.status === 403 || res.status === 404) sawPrivate = true
        continue
      }
      const text = await res.text()
      // A private sheet answers with Google's sign-in page instead of CSV.
      if (/^\s*<(!doctype|html)/i.test(text)) {
        sawPrivate = true
        continue
      }
      return text
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      // CORS refusals land here; try the next URL.
    }
  }
  if (sawPrivate) throw new SheetError('private', 'Google wouldn’t open the sheet')
  throw new SheetError('network', 'Couldn’t reach Google Sheets')
}

// ---------- CSV → rows ----------

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

function num(raw: unknown): number | null {
  if (raw == null) return null
  const s = String(raw).trim().replace(',', '.')
  if (!s) return null
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : null
}

export function parseLog(csv: string, today = new Date()): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  })
  const headers = parsed.meta.fields ?? []
  const find = (...names: string[]) => headers.find((h) => names.includes(norm(h)))
  const hDate = find('date')
  const hDay = find('day', 'workout')
  const hEx = find('exercise', 'exercisename')
  const hKg = find('kg', 'weight', 'weightkg')
  const hNotes = find('notes', 'note', 'mynotes')
  const hTrainer = find('trainernotes', 'trainernote', 'coachnotes')
  const setCols = headers
    .map((h) => ({ h, n: /^set\s*(\d+)$/i.exec(h.trim())?.[1] }))
    .filter((x) => x.n)
    .sort((a, b) => +a.n! - +b.n!)
    .map((x) => x.h)

  if (!hDate || !hEx || setCols.length === 0) {
    throw new SheetError('format', 'The sheet needs Date, Exercise and Set 1, Set 2… columns.')
  }

  const rows: SheetRow[] = []
  let skipped = 0
  let lastDate: string | null = null
  let lastDay = ''
  for (const r of parsed.data) {
    const rawDate = (r[hDate] ?? '').trim()
    const exercise = (r[hEx] ?? '').trim().replace(/\s+/g, ' ')
    const values = setCols.map((c) => num(r[c])).filter((v): v is number => v != null && v > 0)
    if (!exercise || values.length === 0) {
      if (exercise || rawDate) skipped++
      continue
    }
    // A blank date carries the date of the row above (common in sheets).
    const date: string | null = rawDate ? parseSheetDate(rawDate, today) : lastDate
    if (!date) {
      skipped++
      continue
    }
    const dayName = (hDay ? (r[hDay] ?? '').trim() : '') || (rawDate ? '' : lastDay)
    lastDate = date
    lastDay = dayName
    rows.push({
      date,
      dayName,
      exercise,
      kg: hKg ? num(r[hKg]) : null,
      values,
      notes: hNotes ? (r[hNotes] ?? '').trim() : '',
      trainerNotes: hTrainer ? (r[hTrainer] ?? '').trim() : '',
    })
  }
  return { rows, skipped }
}

// ---------- Matching and preview ----------

export interface UnknownName {
  name: string
  sets: number
  /** Best guesses from the exercise list, by id. */
  suggestions: number[]
}

export async function findUnknownNames(rows: SheetRow[]): Promise<{ matched: number; unknown: UnknownName[] }> {
  const exercises = await db.exercises.toArray()
  const byNorm = new Map(exercises.map((e) => [norm(e.name), e.id]))
  const counts = new Map<string, number>()
  for (const r of rows) counts.set(r.exercise, (counts.get(r.exercise) ?? 0) + r.values.length)
  let matched = 0
  const unknown: UnknownName[] = []
  for (const [name, sets] of counts) {
    if (byNorm.has(norm(name))) {
      matched++
      continue
    }
    const words = name.toLowerCase().split(/\W+/).filter((w) => w.length > 1)
    const scored = exercises
      .map((e) => ({ id: e.id, score: words.filter((w) => e.name.toLowerCase().includes(w)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.id)
    unknown.push({ name, sets, suggestions: scored })
  }
  return { matched, unknown }
}

/** Per unknown name: an exercise id, 'new' to create it, or 'skip'. */
export type NameChoice = number | 'new' | 'skip'

export interface ImportSummary {
  sessions: number
  sets: number
  /** Existing rows whose notes changed in the sheet. */
  updated: number
}

function guessEquipment(name: string): Equipment {
  const n = name.toLowerCase()
  if (/\bdb\b|dumb/.test(n)) return 'dumbbell'
  if (/cable|rope|pulldown|pushdown|face pull/.test(n)) return 'cable'
  if (/plank|raise|push-?up|crunch|pull-?up|dip/.test(n) && !/lateral|calf/.test(n)) return 'bodyweight'
  if (/barbell|squat|deadlift|bench/.test(n)) return 'barbell'
  return 'machine'
}

/** Counts what an import would add, without writing anything. */
export async function previewImport(rows: SheetRow[], choices: Record<string, NameChoice>) {
  const ids = await resolveExercises(rows, choices, false)
  const kept = rows.filter((r) => ids.get(r.exercise) !== undefined)
  const keys = new Set(kept.map((r) => `${r.date}|${r.dayName}`))
  const latestDate = kept.reduce((m, r) => (r.date > m ? r.date : m), '')
  const latest = kept.filter((r) => r.date === latestDate)
  return {
    sessions: keys.size,
    sets: kept.reduce((n, r) => n + r.values.length, 0),
    latest,
    left: rows.length - kept.length,
  }
}

async function resolveExercises(rows: SheetRow[], choices: Record<string, NameChoice>, create: boolean) {
  const exercises = await db.exercises.toArray()
  const byNorm = new Map(exercises.map((e) => [norm(e.name), e.id]))
  const out = new Map<string, number | -1>()
  for (const r of rows) {
    if (out.has(r.exercise)) continue
    const known = byNorm.get(norm(r.exercise))
    if (known != null) {
      out.set(r.exercise, known)
      continue
    }
    const choice = choices[r.exercise]
    if (typeof choice === 'number') out.set(r.exercise, choice)
    else if (choice === 'new') {
      if (!create) {
        out.set(r.exercise, -1)
        continue
      }
      const equipment = guessEquipment(r.exercise)
      const timed = rows.some((x) => x.exercise === r.exercise && x.kg == null) && /plank|hold|hang/i.test(r.exercise)
      const id = (await db.exercises.add({
        name: r.exercise,
        equipment,
        weightStep: defaultStep(equipment),
        perHand: equipment === 'dumbbell',
        timed,
        userNote: '',
      } as never)) as number
      byNorm.set(norm(r.exercise), id)
      out.set(r.exercise, id)
    }
  }
  // Skipped names are left out, so callers test with `.get() !== undefined`.
  return out
}

/**
 * Writes sheet rows into the database in one transaction.
 * Dedupe key is date + day + exercise, so running it twice adds nothing new.
 */
export async function applyImport(rows: SheetRow[], choices: Record<string, NameChoice>): Promise<ImportSummary> {
  const summary: ImportSummary = { sessions: 0, sets: 0, updated: 0 }
  await db.transaction('rw', [db.exercises, db.days, db.sessions, db.sessionExercises, db.sets, db.meta], async () => {
    const ids = await resolveExercises(rows, choices, true)
    const days = await db.days.toArray()
    const dayByNorm = new Map(days.map((d) => [norm(d.name), d]))

    const groups = new Map<string, SheetRow[]>()
    for (const r of rows) {
      if (ids.get(r.exercise) === undefined) continue
      const k = `${r.date}|${r.dayName}`
      groups.set(k, [...(groups.get(k) ?? []), r])
    }

    for (const group of groups.values()) {
      const { date, dayName } = group[0]
      let session = await db.sessions.where('[date+dayName]').equals([date, dayName]).first()
      if (!session) {
        const id = (await db.sessions.add({
          dayId: dayByNorm.get(norm(dayName))?.id ?? null,
          dayName,
          date,
          feeling: '',
          pain: false,
          source: 'import',
        } as never)) as number
        session = await db.sessions.get(id)
        summary.sessions++
      }
      const existing = await db.sessionExercises.where('sessionId').equals(session!.id).toArray()
      for (const [i, r] of group.entries()) {
        const exerciseId = ids.get(r.exercise)! as number
        const ex = await db.exercises.get(exerciseId)
        const already = existing.find((e) => e.exerciseId === exerciseId)
        if (already) {
          if (
            session!.source === 'import' &&
            ((r.trainerNotes && r.trainerNotes !== already.trainerNote) || (r.notes && r.notes !== already.userNote))
          ) {
            await db.sessionExercises.update(already.id, {
              trainerNote: r.trainerNotes || already.trainerNote,
              userNote: r.notes || already.userNote,
            })
            summary.updated++
          }
          continue
        }
        const seId = (await db.sessionExercises.add({
          sessionId: session!.id,
          exerciseId,
          date,
          order: existing.length + i,
          plannedSets: r.values.length,
          userNote: r.notes,
          trainerNote: r.trainerNotes,
          skipped: false,
        } as never)) as number
        for (const [n, value] of r.values.entries()) {
          await db.sets.add({
            sessionExerciseId: seId,
            sessionId: session!.id,
            exerciseId,
            setNo: n + 1,
            weightKg: ex?.timed ? null : r.kg,
            value,
          } as never)
          summary.sets++
        }
      }
    }
    await setMeta('lastSync', Date.now())
  })
  return summary
}
