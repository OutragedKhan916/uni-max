import { useState, type FormEvent } from 'react'
import { newId, upsert, useStore } from '../lib/store'
import type { Course } from '../lib/types'
import { Drawer, Field, focusFirstError, useDraft } from './ui'

export default function CourseDrawer({ course, onClose }: { course?: Course; onClose: () => void }) {
  const { data, update } = useStore()
  const initial = {
    code: course?.code ?? '', name: course?.name ?? '', credits: String(course?.credits ?? 3),
    semester: course?.semester ?? data.settings.currentSemester, instructor: course?.instructor ?? '',
    room: course?.room ?? '', schedule: course?.schedule ?? '', notes: course?.notes ?? '',
    finalLetter: course?.finalLetter ?? '',
  }
  const [form, set, clear] = useDraft(`course:${course?.id ?? 'new'}`, initial)
  const [submitted, setSubmitted] = useState(false)
  const credits = Number(form.credits)
  const errors = {
    code: form.code.trim() ? '' : 'Enter a course code, such as MTH 103.',
    credits: form.credits.trim() && credits >= 0 && credits <= 30 ? '' : 'Enter credit hours from 0 to 30.',
    semester: form.semester.trim() ? '' : 'Enter a semester, such as Fall 2026.',
  }
  const discard = () => { clear(); onClose() }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return focusFirstError(e.currentTarget)
    const next: Course = {
      ...form, id: course?.id ?? newId(), credits, code: form.code.trim(), name: form.name.trim(),
      semester: form.semester.trim(), assessments: course?.assessments ?? [],
    }
    update((d) => ({ ...d, courses: upsert(d.courses, next) }))
    discard()
  }

  const field = (key: keyof typeof initial) => ({ value: form[key], onChange: (v: string) => set({ [key]: v }), submitted })

  return (
    <Drawer title={course ? 'Edit course' : 'Add course'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div data-invalid={Boolean(errors.code)}><Field label="Course code" autoFocus {...field('code')} error={errors.code} /></div>
        <Field label="Course name" optional {...field('name')} />
        <div data-invalid={Boolean(errors.credits)}><Field label="Credit hours" type="number" {...field('credits')} error={errors.credits} /></div>
        <div data-invalid={Boolean(errors.semester)}>
          <Field label="Semester" {...field('semester')} error={errors.semester} suggestions={[...new Set(data.courses.map((c) => c.semester))]} />
        </div>
        <Field label="Instructor" optional {...field('instructor')} />
        <Field label="Room" optional {...field('room')} />
        <Field label="Class times" optional placeholder="Mon, Wed 10:00–11:15" {...field('schedule')} />
        <Field label="Notes" optional multiline {...field('notes')} />
        <Field
          label="Official final grade" optional {...field('finalLetter')} help="Set this once the grade is posted. It replaces the calculated grade."
          options={[['', 'Calculate from scores'], ...data.settings.scale.map((g): [string, string] => [g.letter, g.letter])]}
        />
        <div className="actions end">
          <button type="button" className="btn" onClick={discard}>Discard changes</button>
          <button type="submit" className="btn primary">Save course</button>
        </div>
      </form>
    </Drawer>
  )
}
