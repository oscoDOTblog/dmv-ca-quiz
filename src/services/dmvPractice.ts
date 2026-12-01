export const DMV_MISSES_STORAGE_KEY = 'california-dmv.misses.v1'

type MissCounts = Record<string, number>

export function loadDmvMissCounts(): MissCounts {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(DMV_MISSES_STORAGE_KEY) ?? '{}')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}

    return Object.fromEntries(
      Object.entries(saved).filter(
        ([id, count]) =>
          /^[1-9]\d*$/.test(id) &&
          typeof count === 'number' &&
          Number.isSafeInteger(count) &&
          count > 0,
      ),
    )
  } catch {
    return {}
  }
}

export function clearDmvMissCounts(): MissCounts {
  try {
    window.localStorage.removeItem(DMV_MISSES_STORAGE_KEY)
  } catch {
    // Keep the counts available for this visit when browser storage is unavailable.
  }
  return {}
}

export function recordDmvMiss(questionId: number, currentCounts: MissCounts): MissCounts {
  const counts = loadDmvMissCounts()
  for (const [id, count] of Object.entries(currentCounts)) {
    counts[id] = Math.max(count, counts[id] ?? 0)
  }

  counts[questionId] = Math.min((counts[questionId] ?? 0) + 1, Number.MAX_SAFE_INTEGER)
  try {
    window.localStorage.setItem(DMV_MISSES_STORAGE_KEY, JSON.stringify(counts))
  } catch {
    // Keep the counts available for this visit when browser storage is unavailable.
  }
  return counts
}
