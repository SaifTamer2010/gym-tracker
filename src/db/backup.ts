import { ALL_TABLES, db } from './schema'

const FORMAT = 'gym-tracker-backup'

export async function exportBackup() {
  const data: Record<string, unknown[]> = {}
  for (const t of ALL_TABLES) data[t] = await db.table(t).toArray()
  const blob = new Blob([JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), data })], {
    type: 'application/json',
  })
  const name = `gym-backup-${new Date().toISOString().slice(0, 10)}.json`
  const file = new File([blob], name, { type: 'application/json' })
  // On iPhone the share sheet lets you save to Files or send it.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

/** Replaces everything on this phone with the backup. */
export async function importBackup(file: File) {
  const json = JSON.parse(await file.text())
  if (json?.format !== FORMAT || typeof json.data !== 'object') throw new Error('This isn’t a Gym Tracker backup file.')
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear()
      const rows = json.data[t]
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkAdd(rows)
    }
  })
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
  } catch {
    /* not supported */
  }
}
