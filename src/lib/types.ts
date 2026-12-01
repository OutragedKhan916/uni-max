export type Assessment = { id: string; name: string; weight: number; score: number | null }

export type Course = {
  id: string
  code: string
  name: string
  credits: number
  semester: string
  instructor: string
  room: string
  schedule: string
  notes: string
  /** Official letter grade. When set it overrides the calculated grade. */
  finalLetter: string
  assessments: Assessment[]
}

export type TaskKind = 'todo' | 'homework'

export type Task = {
  id: string
  title: string
  kind: TaskKind
  courseId: string
  /** YYYY-MM-DD, or '' for no due date */
  due: string
  notes: string
  done: boolean
  /** Set once the task has been added to Google Calendar */
  eventId?: string
}

export type Grade = { letter: string; min: number; points: number }

export type Settings = {
  currentSemester: string
  priorGpa: number
  priorCredits: number
  scale: Grade[]
  googleClientId: string
}

export type Data = { version: 1; courses: Course[]; tasks: Task[]; settings: Settings }
