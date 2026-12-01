import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { courseStats, DEFAULT_SCALE as scale, gpa, gradeFor } from './gpa'
import type { Assessment, Course } from './types'

const a = (weight: number, score: number | null): Assessment => ({ id: `${weight}-${score}`, name: 'x', weight, score })
const course = (assessments: Assessment[], extra: Partial<Course> = {}): Course => ({
  id: 'c', code: 'C', name: 'C', credits: 3, semester: 'Fall 2026', instructor: '', room: '',
  schedule: '', notes: '', finalLetter: '', assessments, ...extra,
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
  it('lets the official letter override scores', () => {
    const s = courseStats(course([a(100, 20)], { finalLetter: 'B+' }), scale)
    assert.deepEqual([s.current?.points, s.best?.points, s.worst?.points], [3.3, 3.3, 3.3])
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
