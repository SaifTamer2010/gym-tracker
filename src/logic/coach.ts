import { db } from '../db/schema'
import { bmi, bodyEntries, getGoal, getSex, GOAL_LABEL, inbodyParts } from './body'
import { formatDate } from './dates'
import { fmtKg } from './progression'
import { getActiveProgram } from './rotation'
import { ACTIONS_PROMPT } from './aiActions'

export const COACH_MODEL = 'claude-opus-5-6'
const KEY_STORE = 'ai:anthropicKey'
const RECENT_SESSIONS = 8

// ---------- API key (stays in this browser, never in backups) ----------

export function getApiKey() {
  return localStorage.getItem(KEY_STORE) ?? ''
}

export function setApiKey(key: string) {
  if (key) localStorage.setItem(KEY_STORE, key)
  else localStorage.removeItem(KEY_STORE)
}

// ---------- Context: everything the coach needs, as plain text ----------

export const COACH_RULES = `You are my strength coach. Use my data below to answer.
Be direct and practical: give exact weights, reps and sets when it helps.
Keep answers short, in plain text. Use simple "-" bullets, no tables or headings.
If something looks risky (pain, big weight jumps, very fast weight loss), say so.

${ACTIONS_PROMPT}`

export async function buildContext() {
  const lines: string[] = []

  const goal = await getGoal()
  lines.push('ABOUT ME')
  const sex = await getSex()
  lines.push(`- Sex: ${sex ?? 'not set'}`)
  if (goal) {
    lines.push(`- Goal: ${GOAL_LABEL[goal.kind]}${goal.targetKg ? `, target weight ${goal.targetKg} kg` : ''}`)
    if (goal.note.trim()) lines.push(`- Goal note: ${goal.note.trim()}`)
  } else lines.push('- Goal: not set')

  const body = await bodyEntries()
  if (body.length) {
    const b = body[0]
    const extra = inbodyParts(b)
    const bm = bmi(b)
    lines.push(
      `- Latest check-in (${formatDate(b.date)}): ${b.weightKg} kg${b.heightCm ? `, ${b.heightCm} cm` : ''}${bm ? `, BMI ${bm}` : ''}${extra.length ? `, ${extra.join(', ')}` : ''}`,
    )
    if (body.length > 1) {
      const hist = body
        .slice(0, 12)
        .reverse()
        .map((e) => `${formatDate(e.date)} ${e.weightKg} kg${e.fatPct != null ? ` (${e.fatPct}% fat)` : ''}`)
      lines.push(`- Weight over time: ${hist.join('; ')}`)
    }
  } else lines.push('- Body stats: none logged yet')

  const program = await getActiveProgram()
  if (program) {
    lines.push('', `MY PROGRAM: ${program.name} (${program.dayIds.length} days, rotating)`)
    for (const dayId of program.dayIds) {
      const day = await db.days.get(dayId)
      if (!day) continue
      const plan = (await db.dayExercises.where('dayId').equals(dayId).toArray()).sort((a, b) => a.order - b.order)
      const exs = await db.exercises.bulkGet(plan.map((p) => p.exerciseId))
      const items = plan.map((p, i) => {
        const ex = exs[i]
        const range = p.repMin === p.repMax ? `${p.repMin}` : `${p.repMin}-${p.repMax}`
        return `${ex?.name ?? '?'} ${p.sets}x${range}${ex?.timed ? 's' : ''}`
      })
      lines.push(`- ${day.name}: ${items.join(', ')}`)
    }
  }

  const sessions = (await db.sessions.toArray())
    .filter((s) => s.source === 'import' || s.endAt)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .slice(0, RECENT_SESSIONS)

  lines.push('', `RECENT WORKOUTS (newest first, last ${sessions.length})`)
  if (!sessions.length) lines.push('- None logged yet')
  for (const s of sessions) {
    const flags = [s.feeling && `felt ${s.feeling}`, s.pain && 'PAIN reported'].filter(Boolean).join(', ')
    lines.push(`- ${formatDate(s.date)} · ${s.dayName || 'Session'}${flags ? ` · ${flags}` : ''}`)
    const ses = (await db.sessionExercises.where('sessionId').equals(s.id).toArray()).sort((a, b) => a.order - b.order)
    const sets = await db.sets.where('sessionId').equals(s.id).toArray()
    for (const se of ses) {
      const ex = await db.exercises.get(se.exerciseId)
      if (!ex) continue
      const mine = sets.filter((x) => x.sessionExerciseId === se.id).sort((a, b) => a.setNo - b.setNo)
      const unit = ex.timed ? 's' : ''
      const perHand = ex.perHand ? '/hand' : ''
      const done = se.skipped
        ? 'skipped'
        : mine.length
          ? mine.map((x) => (x.weightKg != null ? `${fmtKg(x.weightKg)}kg${perHand}x${x.value}${unit}` : `${x.value}${unit || ' reps'}`)).join(', ')
          : 'no sets'
      const notes = [se.trainerNote && `trainer: ${se.trainerNote}`, se.userNote && `me: ${se.userNote}`].filter(Boolean).join(' · ')
      lines.push(`  - ${ex.name}: ${done}${notes ? ` · ${notes}` : ''}`)
    }
  }

  return lines.join('\n')
}

export const DEFAULT_QUESTION = 'How am I doing toward my goal, and what should I change over the next month?'

/** One block of text to paste into any AI app (Claude, ChatGPT, Codex…). */
export async function buildCopyPrompt(question: string) {
  return `${COACH_RULES}\n\n${await buildContext()}\n\nMY QUESTION: ${question.trim() || DEFAULT_QUESTION}`
}

/** Opens the share sheet on iPhone (pick the AI app), or copies. Returns what happened. */
export async function shareOrCopy(text: string): Promise<'shared' | 'copied' | 'failed'> {
  if (navigator.share) {
    try {
      await navigator.share({ text })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'failed'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

// ---------- In-app chat with the user's own Claude API key ----------

export type ChatMsg = { role: 'user' | 'assistant'; content: string }

export class CoachError extends Error {}

export async function askCoach(apiKey: string, history: ChatMsg[], onText: (delta: string) => void, signal?: AbortSignal) {
  // Loaded only when the coach is used, so the rest of the app stays small.
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  const system = `${COACH_RULES}\n\n${await buildContext()}`

  try {
    const stream = client.beta.messages.stream(
      {
        model: COACH_MODEL,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        cache_control: { type: 'ephemeral' },
        system,
        messages: history,
      },
      { signal },
    )
    stream.on('text', onText)
    const msg = await stream.finalMessage()
    if (msg.stop_reason === 'refusal') throw new CoachError('The coach couldn’t answer that one. Try asking another way.')
    if (msg.stop_reason === 'max_tokens') onText('\n\n(Answer was cut off.)')
  } catch (e) {
    if (e instanceof CoachError) throw e
    if (e instanceof Anthropic.APIUserAbortError) throw new CoachError('Stopped.')
    if (e instanceof Anthropic.AuthenticationError) throw new CoachError('Your API key isn’t valid. Check it in Settings.')
    if (e instanceof Anthropic.PermissionDeniedError) throw new CoachError('This API key can’t use the coach model. Check your Claude Console account.')
    if (e instanceof Anthropic.RateLimitError) throw new CoachError('Too many requests right now. Wait a minute and try again.')
    if (e instanceof Anthropic.BadRequestError) {
      const m = e.message.toLowerCase()
      throw new CoachError(m.includes('credit') ? 'Your Claude account is out of credits. Add some in the Claude Console.' : `Claude said: ${e.message}`)
    }
    if (e instanceof Anthropic.APIConnectionError) throw new CoachError('Couldn’t reach Claude. Check your connection.')
    if (e instanceof Anthropic.APIError) throw new CoachError(`Claude error ${e.status ?? ''}. Try again later.`)
    throw new CoachError('Something went wrong. Try again.')
  }
}
