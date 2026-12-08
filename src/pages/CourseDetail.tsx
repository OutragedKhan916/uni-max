import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import CourseDrawer from '../components/CourseDrawer'
import TaskDrawer from '../components/TaskDrawer'
import TaskTable from '../components/TaskTable'
import { ConfirmDialog, Drawer, EmptyState, Field, focusFirstError, useDraft } from '../components/ui'
import { courseStats, formatPercent } from '../lib/gpa'
import { newId, upsert, useStore } from '../lib/store'
import { byDue } from '../lib/tasks'
import type { Assessment, Course, Task } from '../lib/types'

const TABS = [['grades', 'Grades'], ['homework', 'Homework'], ['details', 'Details']]

export default function CourseDetail() {
  const { id } = useParams()
  const { data, update } = useStore()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const course = data.courses.find((c) => c.id === id)
  const tab = params.get('tab') ?? 'grades'

  if (!course) {
    return (
      <section className="panel">
        <EmptyState title="Course not found" body="It may have been deleted, or the link is from another device.">
          <Link className="btn primary" to="/courses">View courses</Link>
        </EmptyState>
      </section>
    )
  }

  const linked = data.tasks.filter((t) => t.courseId === course.id).length

  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/courses">Courses</Link> › <span aria-current="page">{course.code}</span></nav>
      <div className="page-header">
        <div>
          <h1>{course.code}{course.name && ` · ${course.name}`}</h1>
          <p className="muted">{course.semester} · {course.credits} credits{course.finalLetter && ` · Final grade ${course.finalLetter}`}</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => setEditing(true)}>Edit course</button>
          <button className="btn danger-quiet" onClick={() => setDeleting(true)}>Delete course</button>
        </div>
      </div>

      <nav className="tabs" aria-label="Course sections">
        {TABS.map(([key, label]) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setParams({ tab: key }, { replace: true })}>{label}</button>
        ))}
      </nav>

      {tab === 'grades' && <Grades course={course} />}
      {tab === 'homework' && <Homework course={course} />}
      {tab === 'details' && (
        <section className="panel">
          <dl className="details">
            {([['Instructor', course.instructor], ['Room', course.room], ['Class times', course.schedule], ['Notes', course.notes]] as const).map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value || <span className="muted">Not added</span>}</dd></div>
            ))}
          </dl>
        </section>
      )}

      {editing && <CourseDrawer course={course} onClose={() => setEditing(false)} />}
      {deleting && (
        <ConfirmDialog
          title={`Delete course “${course.code}”?`}
          body={`Its details and graded items (${course.assessments.length}) are removed. Linked tasks (${linked}) stay, without a course. This cannot be undone.`}
          action="Delete course"
          onClose={() => setDeleting(false)}
          onConfirm={() => {
            update((d) => ({
              ...d,
              courses: d.courses.filter((c) => c.id !== course.id),
              tasks: d.tasks.map((t) => (t.courseId === course.id ? { ...t, courseId: '' } : t)),
            }))
            navigate('/courses', { replace: true })
          }}
        />
      )}
    </>
  )
}

function Grades({ course }: { course: Course }) {
  const { data, update } = useStore()
  const stats = courseStats(course, data.settings.scale)
  const pts = course.basis === 'points'
  const [drawer, setDrawer] = useState<{ item?: Assessment } | null>(null)
  const save: Save = (change) =>
    update((d) => ({ ...d, courses: d.courses.map((c) => (c.id === course.id ? { ...c, assessments: change(c.assessments) } : c)) }))

  return (
    <>
      <dl className="tiles three">
        {([['Current', stats.current], ['Best possible', stats.best], ['Worst case', stats.worst]] as const).map(([label, result]) => (
          <div key={label} className="panel tile">
            <dt>{label}</dt>
            <dd className="value">{result?.letter ?? '—'}</dd>
            <dd className="muted small">{result ? (result.percent === null ? 'Official grade' : formatPercent(result.percent)) : 'No scores yet'}</dd>
          </div>
        ))}
      </dl>
      {stats.totalWeight > 100 && (
        <p className="notice error" role="alert">Weights add up to {stats.totalWeight}%, so projections are off. Edit the items until the total is 100% or less.</p>
      )}
      <div className="section-head">
        <p className="muted">{stats.gradedWeight}% of the course graded · {stats.totalWeight}% listed</p>
        <button className="btn primary" onClick={() => setDrawer({})}>Add graded item</button>
      </div>
      <section className="panel">
        <div className="table-scroll">
          <table>
            <caption className="sr-only">Graded items</caption>
            <thead><tr><th scope="col">Item</th><th scope="col">{pts ? 'Points possible' : 'Weight'}</th><th scope="col">{pts ? 'Points earned' : 'Score (%)'}</th></tr></thead>
            <tbody>
              {course.assessments.map((a) => (
                <tr key={a.id}>
                  <td className="primary-cell"><button className="row-link" onClick={() => setDrawer({ item: a })}>{a.name}</button></td>
                  <td className="num">{a.weight}{pts ? '' : '%'}</td>
                  <td>
                    <ScoreInput key={`${a.id}:${a.score}`} item={a} points={pts} onSave={(score) => save((list) => upsert(list, { ...a, score }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!course.assessments.length && (
          <EmptyState title="No graded items yet" body="Add exams, quizzes and homework with their weights from the syllabus.">
            <button className="btn" onClick={() => setDrawer({})}>Add your first item</button>
          </EmptyState>
        )}
      </section>
      {drawer && <ItemDrawer course={course} item={drawer.item} save={save} onClose={() => setDrawer(null)} />}
    </>
  )
}

type Save = (change: (list: Assessment[]) => Assessment[]) => void

/** null = not graded yet, undefined = not a valid score. */
const parseScore = (text: string): number | null | undefined => {
  if (!text.trim()) return null
  const n = Number(text)
  return n >= 0 && n <= 200 ? n : undefined
}

/** In-place score edit: Enter or leaving the field saves, Escape restores. */
function ScoreInput({ item, points, onSave }: { item: Assessment; points: boolean; onSave: (score: number | null) => void }) {
  const original = item.score === null ? '' : String(item.score)
  const [text, setText] = useState(original)
  const [invalid, setInvalid] = useState(false)
  const commit = () => {
    const score = parseScore(text)
    if (score === undefined) setInvalid(true)
    else if (score !== item.score) onSave(score)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commit()
    if (e.key === 'Escape') { setText(original); setInvalid(false) }
  }
  return (
    <div className="score">
      <input
        value={text} inputMode="decimal" placeholder="—" aria-label={`Score for ${item.name}, ${points ? 'points' : 'percent'}`}
        aria-invalid={invalid || undefined} onChange={(e) => { setText(e.target.value); setInvalid(false) }}
        onFocus={() => setInvalid(false)} onBlur={commit} onKeyDown={onKey}
      />
      <span className="field-error" role="alert">{invalid ? 'Use 0–200' : ''}</span>
    </div>
  )
}

function ItemDrawer({ course, item, save, onClose }: { course: Course; item?: Assessment; save: Save; onClose: () => void }) {
  const [form, set, clear] = useDraft(`item:${course.id}:${item?.id ?? 'new'}:${item?.score ?? ''}`, {
    name: item?.name ?? '', weight: item ? String(item.weight) : '', score: item?.score == null ? '' : String(item.score),
  })
  const [submitted, setSubmitted] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const pts = course.basis === 'points'
  const maxWeight = pts ? course.totalPoints : 100
  const weight = Number(form.weight)
  const score = parseScore(form.score)
  const errors = {
    name: form.name.trim() ? '' : 'Enter a name, such as Midterm.',
    weight: form.weight.trim() && weight >= 0 && weight <= maxWeight ? '' : `Enter ${pts ? 'the points possible' : 'a weight'} from 0 to ${maxWeight}.`,
    score: score === undefined ? 'Enter a score from 0 to 200, or leave it empty.' : '',
  }
  const discard = () => { clear(); onClose() }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return focusFirstError(e.currentTarget)
    save((list) => upsert(list, { id: item?.id ?? newId(), name: form.name.trim(), weight, score: score ?? null }))
    discard()
  }
  return (
    <Drawer title={item ? 'Edit graded item' : 'Add graded item'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div data-invalid={Boolean(errors.name)}><Field label="Name" autoFocus value={form.name} onChange={(name) => set({ name })} error={errors.name} submitted={submitted} /></div>
        <div data-invalid={Boolean(errors.weight)}><Field label={pts ? `Points possible (course total ${course.totalPoints})` : 'Weight (% of course)'} type="number" value={form.weight} onChange={(w) => set({ weight: w })} error={errors.weight} submitted={submitted} /></div>
        <div data-invalid={Boolean(errors.score)}><Field label={pts ? 'Points earned' : 'Score (%)'} optional type="number" help="Leave empty until it is graded." value={form.score} onChange={(s) => set({ score: s })} error={errors.score} submitted={submitted} /></div>
        <div className="actions end">
          <button type="button" className="btn" onClick={discard}>Discard changes</button>
          <button type="submit" className="btn primary">Save item</button>
        </div>
      </form>
      {item && (
        <section className="drawer-section">
          <button type="button" className="btn danger-quiet" onClick={() => setConfirming(true)}>Delete item</button>
        </section>
      )}
      {item && confirming && (
        <ConfirmDialog title={`Delete graded item “${item.name}”?`} body="Its weight and score are removed. This cannot be undone." action="Delete item"
          onClose={() => setConfirming(false)}
          onConfirm={() => { save((list) => list.filter((a) => a.id !== item.id)); discard() }} />
      )}
    </Drawer>
  )
}

function Homework({ course }: { course: Course }) {
  const { data } = useStore()
  const [drawer, setDrawer] = useState<{ task?: Task } | null>(null)
  const tasks = data.tasks.filter((t) => t.courseId === course.id).sort(byDue)
  return (
    <>
      <div className="section-head">
        <p className="muted">Homework and to-dos for {course.code}</p>
        <button className="btn primary" onClick={() => setDrawer({})}>Add homework</button>
      </div>
      <section className="panel">
        <TaskTable caption={`Tasks for ${course.code}`} tasks={tasks} onOpen={(task) => setDrawer({ task })} />
        {!tasks.length && (
          <EmptyState title="No homework yet" body="Add assignments to see their due dates here and on your calendar.">
            <button className="btn" onClick={() => setDrawer({})}>Add your first assignment</button>
          </EmptyState>
        )}
      </section>
      {drawer && <TaskDrawer task={drawer.task} defaults={{ courseId: course.id, kind: 'homework' }} onClose={() => setDrawer(null)} />}
    </>
  )
}
