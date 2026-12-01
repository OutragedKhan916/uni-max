const pad = (n: number) => String(n).padStart(2, '0')

/** Local-time YYYY-MM-DD (toISOString would shift the day across timezones). */
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const todayKey = () => toKey(new Date())

export const formatDay = (key: string) =>
  fromKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

export function dueLabel(due: string, done: boolean) {
  if (!due) return 'No due date'
  const today = todayKey()
  if (due === today) return 'Today'
  if (due === toKey(addDays(new Date(), 1))) return 'Tomorrow'
  if (!done && due < today) return `Overdue · ${formatDay(due)}`
  return formatDay(due)
}

export function guessSemester(d = new Date()) {
  const m = d.getMonth()
  return `${m <= 4 ? 'Spring' : m <= 7 ? 'Summer' : 'Fall'} ${d.getFullYear()}`
}
