import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { guessSemester } from './date'
import { DEFAULT_SCALE } from './gpa'
import type { Course, Data, Task } from './types'

const KEY = 'uni-max:data'

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export const emptyData = (): Data => ({
  version: 1,
  courses: [],
  tasks: [],
  settings: {
    currentSemester: guessSemester(),
    priorGpa: 0,
    priorCredits: 0,
    scale: DEFAULT_SCALE,
    googleClientId: '',
  },
})

const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Turns stored or imported JSON into safe app data. Throws if it is not a uni-max backup. */
export function parseData(input: unknown): Data {
  const raw = obj(input)
  if (raw.version !== 1 || !Array.isArray(raw.courses) || !Array.isArray(raw.tasks)) {
    throw new Error('Not a uni-max backup')
  }
  const base = emptyData()
  const s = obj(raw.settings)
  const scale = Array.isArray(s.scale)
    ? s.scale.map(obj).map((g) => ({ letter: str(g.letter), min: num(g.min), points: num(g.points) })).filter((g) => g.letter)
    : []
  return {
    version: 1,
    courses: raw.courses.map(obj).map((c): Course => ({
      id: str(c.id) || newId(),
      code: str(c.code),
      name: str(c.name),
      credits: num(c.credits),
      semester: str(c.semester),
      instructor: str(c.instructor),
      room: str(c.room),
      schedule: str(c.schedule),
      notes: str(c.notes),
      finalLetter: str(c.finalLetter),
      basis: c.basis === 'points' ? 'points' : 'percent',
      totalPoints: num(c.totalPoints, 100),
      scheme: (Array.isArray(c.scheme) ? c.scheme : []).map(obj)
        .map((g) => ({ letter: str(g.letter), min: num(g.min), points: num(g.points), ...(g.off === true ? { off: true } : {}) }))
        .filter((g) => g.letter),
      assessments: (Array.isArray(c.assessments) ? c.assessments : []).map(obj).map((a) => ({
        id: str(a.id) || newId(),
        name: str(a.name),
        weight: num(a.weight),
        score: typeof a.score === 'number' && Number.isFinite(a.score) ? a.score : null,
        ...(Array.isArray(a.items) && a.items.length
          ? { items: a.items.map((n) => (typeof n === 'number' && Number.isFinite(n) ? n : null)), drop: num(a.drop) }
          : {}),
      })),
      ...(num(c.bonus) ? { bonus: num(c.bonus) } : {}),
    })),
    tasks: raw.tasks.map(obj).map((t): Task => ({
      id: str(t.id) || newId(),
      title: str(t.title),
      kind: t.kind === 'homework' ? 'homework' : 'todo',
      courseId: str(t.courseId),
      due: /^\d{4}-\d{2}-\d{2}$/.test(str(t.due)) ? str(t.due) : '',
      notes: str(t.notes),
      done: t.done === true,
      eventId: str(t.eventId) || undefined,
    })),
    settings: {
      currentSemester: str(s.currentSemester, base.settings.currentSemester),
      priorGpa: num(s.priorGpa),
      priorCredits: num(s.priorCredits),
      transferCredits: num(s.transferCredits),
      scale: scale.length ? scale : base.settings.scale,
      googleClientId: str(s.googleClientId),
      semesters: (Array.isArray(s.semesters) ? s.semesters : []).map((n) => str(n)).filter(Boolean),
    },
  }
}

function load(): { data: Data; problem: string } {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    return { data: raw ? parseData(JSON.parse(raw)) : emptyData(), problem: '' }
  } catch {
    try {
      if (raw) localStorage.setItem(`${KEY}:unreadable`, raw)
    } catch {
      /* storage is unavailable; the message below covers it */
    }
    return {
      data: emptyData(),
      problem: 'Saved data could not be read, so the app started empty. Import a backup in Settings to restore it.',
    }
  }
}

type Store = { data: Data; problem: string; update: (change: (data: Data) => Data) => void }
const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load)
  const [data, setData] = useState(initial.data)
  const [problem, setProblem] = useState(initial.problem)
  const dirty = useRef(false)

  const update = useCallback((change: (data: Data) => Data) => {
    dirty.current = true
    setData(change)
  }, [])

  useEffect(() => {
    if (!dirty.current) return
    dirty.current = false
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      setProblem('Changes are not being saved because browser storage is full or blocked. Export a backup in Settings now.')
    }
  }, [data])

  // Keep two open tabs from overwriting each other.
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return
      try {
        setData(parseData(JSON.parse(e.newValue)))
      } catch {
        /* ignore unreadable writes from another tab */
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  return <StoreContext.Provider value={{ data, problem, update }}>{children}</StoreContext.Provider>
}

export function useStore() {
  const store = useContext(StoreContext)
  if (!store) throw new Error('StoreProvider missing')
  return store
}

export const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]
