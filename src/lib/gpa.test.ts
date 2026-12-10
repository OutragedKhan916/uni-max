import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { courseStats, DEFAULT_SCALE as scale, gpa, gradeFor, semesterProgress, semesterRank } from './gpa'
import type { Assessment, Course } from './types'

const a = (weight: number, score: number | null): Assessment => ({ id: `${weight}-${score}`, name: 'x', weight, score })
const course = (assessments: Assessment[], extra: Partial<Course> = {}): Course => ({
  id: 'c', code: 'C', name: 'C', credits: 3, semester: 'Fall 2026', instructor: '', room: '',
  schedule: '', notes: '', finalLetter: '', basis: 'percent', totalPoints: 100, scheme: [], assessments, ...extra,
})

describe('gradeFor', () => {
  it('uses inclusive cutoffs', () => {
    assert.equal(gradeFor(93, scale)?.letter, 'A')
    assert.equal(gradeFor(92.99, scale)?.letter, 'A-')
    assert.equal(gradeFor(0, scale)?.letter, 'F')
  })
  it('ignores floating point noise at a cutoff', () => {
    assert.equal(gradeFor(89.9999999999, scale)?.letter, 'A-')
  })
})

describe('courseStats', () => {
  it('projects current, best and worst from graded weight', () => {
    const s = courseStats(course([a(30, 90), a(20, 80), a(50, null)]), scale)
    assert.equal(s.current?.percent, 86)
    assert.equal(s.best?.percent, 93)
    assert.equal(s.worst?.percent, 43)
  })
  it('treats weight not yet listed as still open', () => {
    assert.equal(courseStats(course([a(40, 100)]), scale).best?.percent, 100)
    assert.equal(courseStats(course([a(40, 100)]), scale).worst?.percent, 40)
  })
  it('has no current grade before anything is scored', () => {
    const s = courseStats(course([]), scale)
    assert.equal(s.current, null)
    assert.equal(s.best?.letter, 'A')
    assert.equal(s.worst?.letter, 'F')
  })
  it('finds the average needed on the rest for each grade', () => {
    const { needed } = courseStats(course([a(50, 80), a(50, null)]), scale)
    assert.deepEqual(needed[0], { letter: 'A', percent: 106 })
    assert.deepEqual(needed.find((n) => n.letter === 'B'), { letter: 'B', percent: 86 })
    assert.equal(needed.some((n) => n.letter === 'F'), false)
  })
  it('needs nothing once everything is graded', () => {
    assert.deepEqual(courseStats(course([a(100, 80)]), scale).needed, [])
  })
  it('lets the official letter override scores', () => {
    const s = courseStats(course([a(100, 20)], { finalLetter: 'B+' }), scale)
    assert.deepEqual([s.current?.points, s.best?.points, s.worst?.points], [3.3, 3.3, 3.3])
  })
})

describe('categories and bonus', () => {
  const quizzes = (items: (number | null)[], drop: number): Assessment => ({ id: 'q', name: 'Quizzes', weight: 100, score: null, items, drop })
  it('drops the lowest grades', () => {
    const s = courseStats(course([quizzes([100, 90, 20], 1)]), scale)
    assert.equal(s.current?.percent, 95)
    assert.equal(s.worst?.percent, 95)
    assert.equal(s.gradedWeight, 100)
  })
  it('projects a partly graded category', () => {
    const s = courseStats(course([quizzes([80, 60, null, null], 1)]), scale)
    assert.equal(s.current?.percent, 80)
    assert.equal(s.best?.percent, 93.333333)
    assert.equal(s.worst?.percent, 46.666667)
  })
  it('adds bonus to every projection', () => {
    const s = courseStats(course([a(50, 80), a(50, null)], { bonus: 2 }), scale)
    assert.deepEqual([s.current?.percent, s.best?.percent, s.worst?.percent], [82, 92, 42])
    assert.equal(s.needed.find((n) => n.letter === 'B')?.percent, 82)
  })
})

describe('per-course schemes', () => {
  const points = (extra: Partial<Course> = {}) => course([a(100, 80), a(100, null)], { basis: 'points', totalPoints: 500, ...extra })
  it('grades points-based courses against point cutoffs', () => {
    const s = courseStats(points({ scheme: [{ letter: 'A', min: 450, points: 4 }, { letter: 'B', min: 350, points: 3 }, { letter: 'F', min: 0, points: 0 }] }), scale)
    assert.equal(s.current?.percent, 80)
    assert.equal(s.current?.letter, 'B')
    assert.equal(s.best?.letter, 'A')
    assert.equal(s.worst?.letter, 'F')
    assert.equal(s.gradedWeight, 20)
  })
  it('skips grades that are turned off', () => {
    const scheme = [{ letter: 'A', min: 90, points: 4, off: true }, { letter: 'B', min: 80, points: 3 }, { letter: 'F', min: 0, points: 0 }]
    assert.equal(courseStats(course([a(100, 95)], { scheme }), scale).current?.letter, 'B')
  })
})

describe('gpa', () => {
  const courses = [
    course([], { finalLetter: 'A', credits: 3 }),
    course([], { finalLetter: 'C', credits: 1 }),
    course([], { credits: 3 }),
  ]
  it('weights by credits and skips ungraded courses', () => {
    assert.deepEqual(gpa(courses, scale, 'current'), { gpa: 3.5, credits: 4 })
  })
  it('includes ungraded courses in projections', () => {
    assert.ok(Math.abs((gpa(courses, scale, 'best').gpa)! - (26 / 7)) < 1e-9)
    assert.ok(Math.abs((gpa(courses, scale, 'worst').gpa)! - (2)) < 1e-9)
  })
  it('combines prior credits', () => {
    assert.deepEqual(gpa(courses, scale, 'current', { gpa: 3, credits: 4 }), { gpa: 3.25, credits: 8 })
  })
  it('returns null with no credits', () => {
    assert.equal(gpa([], scale, 'current').gpa, null)
  })
})

describe('semesterProgress', () => {
  const courses = [
    course([], { semester: 'Spring 2026', finalLetter: 'A', credits: 3 }),
    course([], { semester: 'Fall 2026', finalLetter: 'B', credits: 3 }),
    course([], { semester: 'Fall 2026', credits: 3 }),
    course([], { semester: 'Spring 2027', finalLetter: 'F', credits: 3 }),
  ]
  const p = semesterProgress(courses, scale, 'Fall 2026', { gpa: 3, credits: 6 })

  it('orders semesters by year, then season', () => {
    assert.ok(semesterRank('Spring 2026') < semesterRank('Summer 2026'))
    assert.ok(semesterRank('Fall 2026') < semesterRank('Spring 2027'))
  })
  it('counts only earlier semesters as "before"', () => {
    assert.deepEqual(p.before, { gpa: (18 + 12) / 9, credits: 9 })
  })
  it('keeps the semester GPA separate from the cumulative GPA', () => {
    assert.deepEqual(p.term, { current: 3, best: 3.5, worst: 1.5 })
  })
  it('projects the cumulative GPA after the semester', () => {
    assert.equal(p.after.credits, 15)
    assert.equal(p.after.current, (30 + 9) / 12)
    assert.equal(p.after.best, (30 + 21) / 15)
    assert.equal(p.after.worst, (30 + 9) / 15)
  })
})
