import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import CourseDrawer from '../components/CourseDrawer'
import { download, EmptyState, Field, PageHeader, Pagination, toCsv, useSlashFocus } from '../components/ui'
import { courseStats, formatGpa, formatPercent, gpa } from '../lib/gpa'
import { useStore } from '../lib/store'

const SIZE = 15
const SEASONS: Record<string, number> = { spring: 1, summer: 2, fall: 3 }
const semesterRank = (s: string) => Number(s.match(/\d{4}/)?.[0] ?? 0) * 10 + (SEASONS[s.split(' ')[0].toLowerCase()] ?? 0)
const SCENARIOS = [
  ['current', 'Current scores hold'],
  ['best', 'Full marks on the rest'],
  ['worst', 'Zero on the rest'],
] as const

export default function Courses() {
  const { data } = useStore()
  const { scale, priorGpa, priorCredits, currentSemester } = data.settings
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [semester, setSemester] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [page, setPage] = useState(1)
  const search = useSlashFocus()

  const semesters = [...new Set(data.courses.map((c) => c.semester))].sort((a, b) => semesterRank(b) - semesterRank(a))
  const needle = query.trim().toLowerCase()
  const shown = data.courses
    .filter((c) => (!semester || c.semester === semester) && (!needle || `${c.code} ${c.name} ${c.instructor}`.toLowerCase().includes(needle)))
    .sort((a, b) => semesterRank(b.semester) - semesterRank(a.semester) || a.code.localeCompare(b.code))
  const pages = Math.max(1, Math.ceil(shown.length / SIZE))
  const current = Math.min(page, pages)
  const reset = () => { setQuery(''); setSemester(''); setPage(1) }

  const target = semester || currentSemester
  const inTerm = data.courses.filter((c) => c.semester === target)
  const prior = { gpa: priorGpa, credits: priorCredits }

  const exportCsv = () =>
    download('uni-max-grades.csv', toCsv([
      ['Course', 'Name', 'Semester', 'Credits', 'Current %', 'Current grade', 'Best grade', 'Worst grade'],
      ...shown.map((c) => {
        const s = courseStats(c, scale)
        return [c.code, c.name, c.semester, c.credits, s.current?.percent ?? '', s.current?.letter ?? '', s.best?.letter ?? '', s.worst?.letter ?? '']
      }),
    ]), 'text/csv')

  return (
    <>
      <PageHeader title="Courses" description="Grades per course, with your semester and cumulative GPA.">
        <button className="btn primary" onClick={() => setParams({ new: '' })}>Add course</button>
      </PageHeader>

      <section className="panel gpa" aria-labelledby="gpa-title">
        <h2 id="gpa-title">GPA projection</h2>
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Scenario</th><th scope="col">{target}</th><th scope="col">Cumulative</th></tr></thead>
            <tbody>
              {SCENARIOS.map(([scenario, label]) => (
                <tr key={scenario}>
                  <th scope="row">{label}</th>
                  <td className="num">{formatGpa(gpa(inTerm, scale, scenario).gpa)}</td>
                  <td className="num">{formatGpa(gpa(data.courses, scale, scenario, prior).gpa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="toolbar" ref={search}>
        <Field label="Search courses" type="search" value={query} onChange={(v) => { setQuery(v); setPage(1) }} placeholder="Press / to search" />
        <button className="btn" aria-expanded={showFilters} aria-controls="filters" onClick={() => setShowFilters(!showFilters)}>
          {showFilters ? 'Hide filters' : 'Show filters'}
        </button>
        <button className="btn" onClick={exportCsv}>Export CSV</button>
      </div>
      {showFilters && (
        <div className="panel filters" id="filters">
          <Field label="Semester" value={semester} onChange={(v) => { setSemester(v); setPage(1) }}
            options={[['', 'All semesters'], ...semesters.map((s): [string, string] => [s, s])]} />
        </div>
      )}
      {semester && (
        <div className="chips">
          <button className="chip" onClick={() => setSemester('')} aria-label={`Remove filter Semester: ${semester}`}>Semester: {semester} ×</button>
          <button className="btn quiet" onClick={reset}>Clear all filters</button>
        </div>
      )}

      <section className="panel">
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Courses</caption>
            <thead>
              <tr><th scope="col">Course</th><th scope="col">Semester</th><th scope="col">Credits</th><th scope="col">Current</th><th scope="col">Best</th><th scope="col">Worst</th></tr>
            </thead>
            <tbody>
              {shown.slice((current - 1) * SIZE, current * SIZE).map((c) => {
                const s = courseStats(c, scale)
                return (
                  <tr key={c.id} className="clickable" onClick={() => navigate(`/courses/${encodeURIComponent(c.id)}`)}>
                    <td className="primary-cell">
                      <Link to={`/courses/${encodeURIComponent(c.id)}`} onClick={(e) => e.stopPropagation()}>{c.code}</Link>
                      {c.name && <span className="muted small block">{c.name}</span>}
                    </td>
                    <td>{c.semester}</td>
                    <td className="num">{c.credits}</td>
                    <td className="num">{s.current ? `${s.current.letter}${s.current.percent === null ? ' (final)' : ` · ${formatPercent(s.current.percent)}`}` : '—'}</td>
                    <td className="num">{s.best?.letter ?? '—'}</td>
                    <td className="num">{s.worst?.letter ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!shown.length && (data.courses.length ? (
          <EmptyState title="No matching courses" body="Nothing matches this search and filter.">
            <button className="btn" onClick={reset}>Clear all filters</button>
          </EmptyState>
        ) : (
          <EmptyState title="Your courses go here" body="Add a course to record scores and see your GPA update.">
            <button className="btn primary" onClick={() => setParams({ new: '' })}>Add your first course</button>
          </EmptyState>
        ))}
      </section>
      <Pagination page={current} pages={pages} onPage={setPage} />

      {params.has('new') && <CourseDrawer onClose={() => setParams({}, { replace: true })} />}
    </>
  )
}
