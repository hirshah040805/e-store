export const MAX_HOMEPAGE_ITEMS = 6

export function getLowestAvailablePosition(
  map: Record<string, number>,
  max = MAX_HOMEPAGE_ITEMS
): number | null {
  const used = new Set(Object.values(map))
  for (let pos = 1; pos <= max; pos++) {
    if (!used.has(pos)) return pos
  }
  return null
}

export function buildSelectionMap<
  T extends { id: string; isActive: boolean; displayOrder: number }
>(items: T[], max = MAX_HOMEPAGE_ITEMS): Record<string, number> {
  const map: Record<string, number> = {}
  const activeSorted = [...items]
    .filter((item) => item.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .slice(0, max)

  for (const item of activeSorted) {
    const used = new Set(Object.values(map))
    const candidate = item.displayOrder
    if (
      Number.isInteger(candidate) &&
      candidate >= 1 &&
      candidate <= max &&
      !used.has(candidate)
    ) {
      map[item.id] = candidate
    } else {
      const next = getLowestAvailablePosition(map, max)
      if (next !== null) map[item.id] = next
    }
  }
  return map
}

export function serializeSelectionMap(map: Record<string, number>): string {
  return JSON.stringify(
    Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, order]) => [id, order])
  )
}

export function validateSelectionEntries(
  entries: Array<{ id: string; displayOrder: number }>,
  max = MAX_HOMEPAGE_ITEMS
): string | null {
  if (entries.length > max) {
    return `You can select a maximum of ${max} items for the homepage.`
  }
  const ids = entries.map((e) => e.id.trim()).filter(Boolean)
  if (ids.length !== entries.length || new Set(ids).size !== ids.length) {
    return "Duplicate item selections are not allowed."
  }
  const positions = entries.map((e) => e.displayOrder)
  if (positions.some((p) => !Number.isInteger(p) || p < 1 || p > max)) {
    return `Display position must be between 1 and ${max}.`
  }
  if (new Set(positions).size !== positions.length) {
    return `Each selected item must have a unique display position between 1 and ${max}.`
  }
  return null
}
