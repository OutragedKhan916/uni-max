import type { Task } from './types'

/** Open before done, then soonest due; undated tasks go last. */
export const byDue = (a: Task, b: Task) =>
  Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title)
