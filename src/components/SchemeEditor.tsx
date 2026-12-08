import type { Grade } from '../lib/types'

export type SchemeRow = { letter: string; min: string; points: string; off: boolean }

export const toRows = (scheme: Grade[], total = 100): SchemeRow[] =>
  scheme.map((g) => ({ letter: g.letter, min: String(roundTo((g.min / 100) * total)), points: String(g.points), off: Boolean(g.off) }))

const roundTo = (n: number) => Math.round(n * 1e4) / 1e4

/** Keeps each cutoff at the same share of the course when the total changes. */
export const rescaleRows = (rows: SchemeRow[], from: number, to: number): SchemeRow[] =>
  from > 0 && to > 0 ? rows.map((r) => (r.min.trim() && Number.isFinite(Number(r.min)) ? { ...r, min: String(roundTo((Number(r.min) / from) * to)) } : r)) : rows

/** Returns the scheme, or a message that says what to fix. The lowest grade is always on and starts at 0. */
export function parseRows(rows: SchemeRow[], total: number): { scheme: Grade[]; error: string } {
  const last = rows.length - 1
  const scheme: Grade[] = rows.map((r, i) => ({
    letter: r.letter,
    min: i === last ? 0 : r.min.trim() ? Number(r.min) : NaN,
    points: r.points.trim() ? Number(r.points) : NaN,
    ...(i !== last && r.off ? { off: true } : {}),
  }))
  const on = scheme.filter((g) => !g.off)
  const bad = on.find((g) => !(g.min >= 0 && g.min <= total) || !(g.points >= 0 && g.points <= 10))
  if (bad) return { scheme, error: `Check ${bad.letter}: the cutoff must be between 0 and ${total}, and GPA points between 0 and 10.` }
  const out = on.findIndex((g, i) => i > 0 && g.min >= on[i - 1].min)
  if (out > 0) return { scheme, error: `Cutoffs must go down from ${on[out - 1].letter} to ${on[out].letter}. Turn a grade off or lower its cutoff.` }
  return { scheme, error: '' }
}

export default function SchemeEditor({ rows, unit, total, error, onChange, onReset }: {
  rows: SchemeRow[]
  unit: '%' | 'pts'
  total: number
  error: string
  onChange: (rows: SchemeRow[]) => void
  onReset: () => void
}) {
  const set = (i: number, patch: Partial<SchemeRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const last = rows.length - 1
  return (
    <fieldset className="scheme">
      <legend>Grading scheme</legend>
      <p className="help">
        {unit === '%' ? 'Lowest percent that earns each grade.' : `Lowest points (out of ${total}) that earn each grade.`} Untick a grade this course does not use.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Use</th>
              <th scope="col">Grade</th>
              <th scope="col">Minimum {unit}</th>
              <th scope="col">GPA points</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.letter} className={r.off ? 'off' : undefined}>
                <td>
                  <input
                    type="checkbox" checked={!r.off} disabled={i === last}
                    aria-label={i === last ? `${r.letter} is always on` : `Use ${r.letter}`}
                    onChange={(e) => set(i, { off: !e.target.checked })}
                  />
                </td>
                <th scope="row">{r.letter}</th>
                <td>
                  <input
                    inputMode="decimal" value={i === last ? '0' : r.min} disabled={r.off || i === last}
                    aria-label={`Minimum ${unit === '%' ? 'percent' : 'points'} for ${r.letter}`}
                    onChange={(e) => set(i, { min: e.target.value })}
                  />
                </td>
                <td>
                  <input
                    inputMode="decimal" value={r.points} disabled={r.off}
                    aria-label={`GPA points for ${r.letter}`}
                    onChange={(e) => set(i, { points: e.target.value })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="field-error" role="alert">{error}</p>
      <button type="button" className="btn" onClick={onReset}>Reset to default scheme</button>
    </fieldset>
  )
}
