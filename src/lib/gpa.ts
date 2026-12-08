import type { Course, Grade } from './types'

export type Scenario = 'current' | 'best' | 'worst'

export const DEFAULT_SCALE: Grade[] = [
  { letter: 'A', min: 93, points: 4 },
  { letter: 'A-', min: 90, points: 3.7 },
  { letter: 'B+', min: 87, points: 3.3 },
  { letter: 'B', min: 83, points: 3 },
  { letter: 'B-', min: 80, points: 2.7 },
  { letter: 'C+', min: 77, points: 2.3 },
  { letter: 'C', min: 73, points: 2 },
  { letter: 'C-', min: 70, points: 1.7 },
  { letter: 'D', min: 60, points: 1 },
  { letter: 'F', min: 0, points: 0 },
]

/** Starting scheme for a new course, as percents. A+ is the highest grade, D the lowest passing one. */
export const DEFAULT_SCHEME: Grade[] = [
  { letter: 'A+', min: 97, points: 4 },
  { letter: 'A', min: 93, points: 4 },
  { letter: 'A-', min: 90, points: 3.7 },
  { letter: 'B+', min: 87, points: 3.3 },
  { letter: 'B', min: 83, points: 3 },
  { letter: 'B-', min: 80, points: 2.7 },
  { letter: 'C+', min: 77, points: 2.3 },
  { letter: 'C', min: 73, points: 2 },
  { letter: 'C-', min: 70, points: 1.7 },
  { letter: 'D+', min: 67, points: 1.3 },
  { letter: 'D', min: 60, points: 1 },
  { letter: 'F', min: 0, points: 0 },
]

const round = (n: number) => Math.round(n * 1e6) / 1e6

export function gradeFor(percent: number, scale: Grade[]): Grade | undefined {
  const sorted = [...scale].sort((a, b) => b.min - a.min)
  return sorted.find((g) => round(percent) >= g.min) ?? sorted[sorted.length - 1]
}

/** The grades a course can earn: its own scheme without the turned-off ones, else the global scale. */
export function courseScale(course: Course, fallback: Grade[]): Grade[] {
  const own = (course.scheme ?? []).filter((g) => !g.off)
  return own.length ? own : fallback
}

export type Outcome = { percent: number | null; letter: string; points: number } | null

export function courseStats(course: Course, fallback: Grade[]) {
  const scale = courseScale(course, fallback)
  const isPoints = course.basis === 'points' && course.totalPoints > 0
  const total = isPoints ? course.totalPoints : 100
  const toPercent = (units: number) => round((units / total) * 100)

  const listed = round(course.assessments.reduce((s, a) => s + a.weight, 0))
  const graded = course.assessments.filter((a) => a.score !== null && a.weight > 0)
  const gradedUnits = round(graded.reduce((s, a) => s + a.weight, 0))
  const earned = round(graded.reduce((s, a) => s + (isPoints ? (a.score as number) : (a.weight * (a.score as number)) / 100), 0))
  const remaining = Math.max(0, total - gradedUnits)

  // `units` is a percent, or points for a points-based course, the same units as the scheme cutoffs.
  const outcome = (units: number | null): Outcome => {
    if (units === null) return null
    const g = gradeFor(units, scale)
    return g ? { percent: toPercent(units), letter: g.letter, points: g.points } : null
  }

  const own = course.scheme?.length ? course.scheme : fallback
  const final = own.find((g) => g.letter === course.finalLetter)
  const fixed: Outcome = final ? { percent: null, letter: final.letter, points: final.points } : null

  return {
    /** Both of these are percents of the whole course, whatever the basis. */
    totalWeight: toPercent(listed),
    gradedWeight: toPercent(gradedUnits),
    current: fixed ?? outcome(gradedUnits > 0 ? (earned / gradedUnits) * total : null),
    best: fixed ?? outcome(earned + remaining),
    worst: fixed ?? outcome(earned),
  }
}

/**
 * Credit-weighted GPA. In the "current" scenario, courses with no grade yet are
 * left out. `prior` adds credits completed before the courses tracked here.
 */
export function gpa(
  courses: Course[],
  scale: Grade[],
  scenario: Scenario,
  prior: { gpa: number; credits: number } = { gpa: 0, credits: 0 },
): { gpa: number | null; credits: number } {
  let credits = prior.credits
  let quality = prior.gpa * prior.credits
  for (const course of courses) {
    const result = courseStats(course, scale)[scenario]
    if (!result || course.credits <= 0) continue
    credits += course.credits
    quality += result.points * course.credits
  }
  return { gpa: credits > 0 ? quality / credits : null, credits }
}

const SEASONS: Record<string, number> = { spring: 1, summer: 2, fall: 3 }

/** Sortable number for names like "Fall 2026"; later semesters rank higher. */
export const semesterRank = (name: string) =>
  Number(name.match(/\d{4}/)?.[0] ?? 0) * 10 + (SEASONS[name.trim().split(' ')[0].toLowerCase()] ?? 0)

/** One semester's GPA, plus the cumulative GPA before it and after it. */
export function semesterProgress(
  courses: Course[],
  scale: Grade[],
  semester: string,
  prior: { gpa: number; credits: number },
) {
  const inTerm = courses.filter((c) => c.semester === semester)
  const earlier = courses.filter((c) => c.semester !== semester && semesterRank(c.semester) < semesterRank(semester))
  const before = gpa(earlier, scale, 'current', prior)
  const base = { gpa: before.gpa ?? 0, credits: before.credits }
  const each = (from?: { gpa: number; credits: number }) => ({
    current: gpa(inTerm, scale, 'current', from).gpa,
    best: gpa(inTerm, scale, 'best', from).gpa,
    worst: gpa(inTerm, scale, 'worst', from).gpa,
  })
  return {
    courses: inTerm,
    before,
    term: each(),
    after: { ...each(base), credits: base.credits + inTerm.reduce((sum, c) => sum + Math.max(0, c.credits), 0) },
  }
}

export const formatGpa = (value: number | null) => (value === null ? '—' : value.toFixed(2))
export const formatPercent = (value: number | null) =>
  value === null ? '—' : `${Number(value.toFixed(1))}%`
