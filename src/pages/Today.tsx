import { Link } from 'react-router-dom'
import { EmptyState, PageHeader } from '../components/ui'
import { addDays, dueLabel, formatDay, todayKey, toKey } from '../lib/date'
import { useCalendarEvents } from '../lib/google'
import { formatGpa, gpa } from '../lib/gpa'
import { useStore } from '../lib/store'
import { byDue } from '../lib/tasks'

export default function Today() {
  const { data } = useStore()
  const { settings, courses, tasks } = data
  const today = todayKey()
  const week = toKey(addDays(new Date(), 7))
  const { events, loading, error, reload, google } = useCalendarEvents(today, week)

  const semester = courses.filter((c) => c.semester === settings.currentSemester)
  const term = gpa(semester, settings.scale, 'current')
  const total = gpa(courses, settings.scale, 'current', { gpa: settings.priorGpa, credits: settings.priorCredits })
  const open = tasks.filter((t) => !t.done).sort(byDue)
  const overdue = open.filter((t) => t.due && t.due < today).length
  const dueSoon = open.filter((t) => t.due >= today && t.due <= week).length

  const tiles = [
    { label: 'Cumulative GPA', value: formatGpa(total.gpa), note: `${total.credits} graded credits` },
    { label: 'Semester GPA', value: formatGpa(term.gpa), note: settings.currentSemester },
    { label: 'Due in 7 days', value: String(dueSoon), note: 'Open tasks' },
    { label: 'Overdue', value: String(overdue), note: 'Open tasks' },
  ]

  return (
    <>
      <PageHeader title="Today" description={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} />
      {!courses.length && !tasks.length && (
        <section className="panel">
          <EmptyState title="Set up your semester" body="Add your courses to track grades and GPA, then add the work that is due.">
            <Link className="btn primary" to="/courses?new">Add your first course</Link>
            <Link className="btn" to="/settings">Import a backup</Link>
          </EmptyState>
        </section>
      )}
      <dl className="tiles">
        {tiles.map((t) => (
          <div key={t.label} className="panel tile">
            <dt>{t.label}</dt>
            <dd className="value">{t.value}</dd>
            <dd className="muted small">{t.note}</dd>
          </div>
        ))}
      </dl>
      <div className="columns">
        <section className="panel" aria-labelledby="next-tasks">
          <div className="panel-head"><h2 id="next-tasks">Next up</h2><Link to="/tasks">View all tasks</Link></div>
          {open.length ? (
            <ul className="rows">
              {open.slice(0, 6).map((t) => (
                <li key={t.id}>
                  <Link to={`/tasks?open=${encodeURIComponent(t.id)}`}>{t.title}</Link>
                  <span className={t.due && t.due < today ? 'overdue small' : 'muted small'}>
                    {[courses.find((c) => c.id === t.courseId)?.code, dueLabel(t.due, false)].filter(Boolean).join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title={tasks.length ? 'Nothing left to do' : 'No tasks yet'} body="New tasks show up here, soonest first."><Link className="btn" to="/tasks?new">Create a task</Link></EmptyState>
          )}
        </section>
        <section className="panel" aria-labelledby="next-events" aria-busy={loading}>
          <div className="panel-head"><h2 id="next-events">Calendar, next 7 days</h2><Link to="/calendar">Open calendar</Link></div>
          {!google.connected ? (
            <EmptyState title="Calendar not connected" body="Connect Google Calendar to see classes and events beside your work.">
              {google.configured
                ? <button className="btn" onClick={google.connect}>Connect Google Calendar</button>
                : <Link className="btn" to="/settings">Set up Google Calendar</Link>}
            </EmptyState>
          ) : loading ? (
            <div className="skeleton" role="status"><span className="sr-only">Loading events</span><i /><i /><i /></div>
          ) : error ? (
            <div className="empty"><p className="field-error" role="alert">{error}</p><button className="btn" onClick={reload}>Reload events</button></div>
          ) : events.length ? (
            <ul className="rows">
              {events.slice(0, 8).map((e) => (
                <li key={e.id}>
                  <a href={e.link} target="_blank" rel="noreferrer">{e.title}</a>
                  <span className="muted small">{formatDay(e.days[0] < today ? today : e.days[0])} · {e.time}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No events this week" body="Events from your primary Google calendar show up here."><Link className="btn" to="/calendar">Open calendar</Link></EmptyState>
          )}
          {!google.connected && error && <p className="field-error pad" role="alert">{error}</p>}
          {google.error && <p className="field-error pad" role="alert">{google.error}</p>}
        </section>
      </div>
    </>
  )
}
