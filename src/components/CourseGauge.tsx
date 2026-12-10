import { courseScale, courseStats, formatPercent } from '../lib/gpa'
import { useStore } from '../lib/store'
import type { Course } from '../lib/types'

const TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90]

/**
 * Vertical 0–100% bar for one course: letter cutoffs, the current score, and
 * hatching over what is already secured (bottom) or no longer reachable (top).
 */
export default function CourseGauge({ course, title }: { course: Course; title: string }) {
  const { data } = useStore()
  const stats = courseStats(course, data.settings.scale)
  const scale = courseScale(course, data.settings.scale)
  const total = course.basis === 'points' && course.totalPoints > 0 ? course.totalPoints : 100
  const passing = scale.filter((g) => g.min > 0)
  const plain = passing.filter((g) => !/[+-]$/.test(g.letter))
  const cutoffs = plain.length ? plain : passing
  const at = (percent: number) => `${Math.min(100, Math.max(0, percent))}%`
  const { current } = stats
  const best = stats.best?.percent ?? null
  const worst = stats.worst?.percent ?? null
  const complete = course.finalLetter ? 100 : Math.min(100, stats.gradedWeight)
  const summary = !current
    ? 'No scores yet'
    : current.percent === null ? `Final ${current.letter}` : `${Number(current.percent.toFixed(1))} ${current.letter}`

  return (
    <div className="gauge-frame course-gauge">
      <h2>{title}</h2>
      <div className="gauge-plot" aria-hidden="true">
        {best !== null && worst !== null && (
          <div className="gauge-band" style={{ bottom: at(worst), height: `calc(${at(best)} - ${at(worst)})` }} />
        )}
        {TICKS.map((t) => <div key={t} className="gauge-tick" style={{ bottom: `calc(${t}% - 24px)` }}>{t}%</div>)}
        {cutoffs.map((g) => (
          <div key={g.letter} className="gauge-cutoff" style={{ bottom: at((g.min / total) * 100) }}><span>{g.letter}</span></div>
        ))}
        <div className="gauge-mark" style={{ bottom: at(current?.percent ?? 50) }}><span>{summary}</span></div>
      </div>
      <p className="gauge-complete" style={{ backgroundSize: `${complete}% 100%` }}>{Number(complete.toFixed(1))}% complete</p>
      <span className="sr-only">
        Current: {summary}. Best possible {formatPercent(best)}, worst case {formatPercent(worst)}.
      </span>
    </div>
  )
}
