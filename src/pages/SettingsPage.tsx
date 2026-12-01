import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ConfirmDialog, download, Field, focusFirstError, PageHeader, useDraft } from '../components/ui'
import { todayKey } from '../lib/date'
import { useGoogle } from '../lib/google'
import { DEFAULT_SCALE } from '../lib/gpa'
import { emptyData, parseData, useStore } from '../lib/store'
import type { Data, Grade } from '../lib/types'

const SECTIONS = [['gpa', 'GPA'], ['scale', 'Grading scale'], ['google', 'Google Calendar'], ['data', 'Your data']]
const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'start' })

export default function SettingsPage() {
  // Remount the forms after an import or erase so they show the new values.
  const [revision, setRevision] = useState(0)
  return (
    <>
      <PageHeader title="Settings" description="GPA details, grading scale, Google Calendar and backups." />
      <div className="settings">
        <nav aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => <button key={id} onClick={() => jump(id)}>{label}</button>)}
        </nav>
        <div className="settings-body">
          <GpaForm key={`gpa${revision}`} />
          <ScaleForm key={`scale${revision}`} />
          <GoogleForm key={`google${revision}`} />
          <DataSection onReplace={() => setRevision((r) => r + 1)} />
        </div>
      </div>
    </>
  )
}

const SavedNote = ({ saved }: { saved: boolean }) => <span className="muted small" role="status">{saved ? 'Saved' : ''}</span>

function GpaForm() {
  const { data, update } = useStore()
  const s = data.settings
  const [form, set, clear] = useDraft('settings:gpa', { semester: s.currentSemester, priorGpa: String(s.priorGpa), priorCredits: String(s.priorCredits) })
  const [submitted, setSubmitted] = useState(false)
  const [saved, setSaved] = useState(false)
  const g = Number(form.priorGpa || 0)
  const c = Number(form.priorCredits || 0)
  const max = Math.max(...s.scale.map((x) => x.points))
  const errors = {
    semester: form.semester.trim() ? '' : 'Enter a semester, such as Fall 2026.',
    priorGpa: g >= 0 && g <= max ? '' : `Enter a GPA from 0 to ${max}.`,
    priorCredits: c >= 0 && c <= 1000 ? '' : 'Enter credits from 0 to 1000.',
  }
  const change = (patch: Partial<typeof form>) => { setSaved(false); set(patch) }
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.values(errors).some(Boolean)) return focusFirstError(e.currentTarget)
    update((d) => ({ ...d, settings: { ...d.settings, currentSemester: form.semester.trim(), priorGpa: g, priorCredits: c } }))
    clear()
    setSaved(true)
  }
  return (
    <section id="gpa" className="panel section">
      <h2>GPA</h2>
      <p className="muted">Enter earlier results only for courses you will not add here, so nothing counts twice.</p>
      <form onSubmit={submit} noValidate>
        <div data-invalid={Boolean(errors.semester)}><Field label="Current semester" value={form.semester} onChange={(v) => change({ semester: v })} error={errors.semester} submitted={submitted} /></div>
        <div data-invalid={Boolean(errors.priorGpa)}><Field label="Earlier cumulative GPA" type="number" value={form.priorGpa} onChange={(v) => change({ priorGpa: v })} error={errors.priorGpa} submitted={submitted} /></div>
        <div data-invalid={Boolean(errors.priorCredits)}><Field label="Earlier graded credits" type="number" value={form.priorCredits} onChange={(v) => change({ priorCredits: v })} error={errors.priorCredits} submitted={submitted} /></div>
        <div className="actions"><button className="btn primary">Save GPA settings</button><SavedNote saved={saved} /></div>
      </form>
    </section>
  )
}

const toRows = (scale: Grade[]) => scale.map((g) => ({ letter: g.letter, min: String(g.min), points: String(g.points) }))

function ScaleForm() {
  const { data, update } = useStore()
  const [rows, setRows] = useState(() => toRows(data.settings.scale))
  const [message, setMessage] = useState({ text: '', error: false })
  const set = (i: number, key: 'min' | 'points', value: string) => {
    setMessage({ text: '', error: false })
    setRows(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const scale = rows.map((r) => ({ letter: r.letter, min: r.min.trim() ? Number(r.min) : NaN, points: r.points.trim() ? Number(r.points) : NaN }))
    const ok =
      scale.every((g, i) => g.min >= 0 && g.min <= 100 && g.points >= 0 && g.points <= 10 && (i === 0 || g.min < scale[i - 1].min)) &&
      scale[scale.length - 1].min === 0
    if (!ok) {
      setMessage({ text: 'The scale was not saved. Cutoffs must go down row by row and end at 0, and every box needs a number.', error: true })
      return
    }
    update((d) => ({ ...d, settings: { ...d.settings, scale } }))
    setMessage({ text: 'Saved', error: false })
  }
  return (
    <section id="scale" className="panel section">
      <h2>Grading scale</h2>
      <p className="muted">Check these cutoffs and points against your university and syllabus.</p>
      <form onSubmit={submit} noValidate>
        <div className="table-scroll">
          <table>
            <thead><tr><th scope="col">Letter</th><th scope="col">Minimum %</th><th scope="col">GPA points</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.letter}>
                  <th scope="row">{r.letter}</th>
                  <td><input inputMode="decimal" aria-label={`Minimum percent for ${r.letter}`} value={r.min} onChange={(e) => set(i, 'min', e.target.value)} /></td>
                  <td><input inputMode="decimal" aria-label={`GPA points for ${r.letter}`} value={r.points} onChange={(e) => set(i, 'points', e.target.value)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="actions">
          <button className="btn primary">Save grading scale</button>
          <button type="button" className="btn" onClick={() => { setRows(toRows(DEFAULT_SCALE)); setMessage({ text: 'Defaults filled in. Save to apply them.', error: false }) }}>Restore defaults</button>
        </div>
        <p className={message.error ? 'field-error' : 'muted small'} role="status">{message.text}</p>
      </form>
    </section>
  )
}

function GoogleForm() {
  const { data, update } = useStore()
  const google = useGoogle()
  const [clientId, setClientId] = useState(data.settings.googleClientId)
  const [saved, setSaved] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const error = clientId.trim() && !clientId.trim().endsWith('.apps.googleusercontent.com') ? 'Paste a client ID that ends in .apps.googleusercontent.com.' : ''
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitted(true)
    if (error) return focusFirstError(e.currentTarget)
    update((d) => ({ ...d, settings: { ...d.settings, googleClientId: clientId.trim() } }))
    setSaved(true)
  }
  return (
    <section id="google" className="panel section">
      <h2>Google Calendar</h2>
      <p className="muted">Shows your primary calendar and adds tasks to it. Google sign-in lasts about an hour per tab.</p>
      <details>
        <summary>Show setup steps</summary>
        <ol>
          <li>In <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">Google Cloud Console</a>, create a project.</li>
          <li>Enable the Google Calendar API.</li>
          <li>Set up the OAuth consent screen and add your email as a test user.</li>
          <li>Create an OAuth client ID of type Web application.</li>
          <li>Under Authorized JavaScript origins, add <code>{window.location.origin}</code>.</li>
          <li>Paste the client ID below and save.</li>
        </ol>
      </details>
      <form onSubmit={submit} noValidate>
        <div data-invalid={Boolean(error)}>
          <Field label="OAuth client ID" value={clientId} onChange={(v) => { setClientId(v); setSaved(false) }} error={error} submitted={submitted}
            placeholder="1234-abc.apps.googleusercontent.com"
            help={GOOGLE_CLIENT_ID ? 'A client ID is built into this site. Fill this in only to override it.' : undefined} />
        </div>
        <div className="actions">
          <button className="btn primary">Save client ID</button>
          {google.connected
            ? <button type="button" className="btn" onClick={google.disconnect}>Disconnect Google Calendar</button>
            : google.configured && <button type="button" className="btn" onClick={google.connect}>Connect Google Calendar</button>}
          <SavedNote saved={saved} />
        </div>
        <p role="status" className="muted small">{google.connected ? 'Connected' : ''}</p>
        {google.error && <p className="field-error" role="alert">{google.error}</p>}
      </form>
    </section>
  )
}

function DataSection({ onReplace }: { onReplace: () => void }) {
  const { data, update } = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ name: string; data: Data } | null>(null)
  const [erasing, setErasing] = useState(false)
  const [message, setMessage] = useState({ text: '', error: false })

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const chosen = e.target.files?.[0]
    e.target.value = ''
    if (!chosen) return
    try {
      setPending({ name: chosen.name, data: parseData(JSON.parse(await chosen.text())) })
      setMessage({ text: '', error: false })
    } catch {
      setMessage({ text: 'That file could not be imported, so your data is unchanged. Choose a .json backup exported from uni-max.', error: true })
    }
  }
  const replace = (next: Data, text: string) => {
    Object.keys(localStorage).filter((k) => k.startsWith('uni-max:draft:')).forEach((k) => localStorage.removeItem(k))
    update(() => next)
    setMessage({ text, error: false })
    onReplace()
  }

  return (
    <section id="data" className="panel section">
      <h2>Your data</h2>
      <p className="muted">Everything is stored in this browser only. Export a backup to move it to another device or keep it safe.</p>
      <div className="actions">
        <button className="btn" onClick={() => download(`uni-max-backup-${todayKey()}.json`, JSON.stringify(data, null, 2), 'application/json')}>Export backup</button>
        <button className="btn" onClick={() => file.current?.click()}>Import backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={read} />
      </div>
      <p className={message.error ? 'field-error' : 'muted small'} role="status">{message.text}</p>
      <div className="danger-zone">
        <h3>Danger zone</h3>
        <button className="btn danger-quiet" onClick={() => setErasing(true)}>Erase all data</button>
      </div>
      {pending && (
        <ConfirmDialog
          title={`Replace your data with “${pending.name}”?`}
          body={`The backup has ${pending.data.courses.length} courses and ${pending.data.tasks.length} tasks. Your current courses (${data.courses.length}) and tasks (${data.tasks.length}) are removed.`}
          action="Replace data" onClose={() => setPending(null)}
          onConfirm={() => { replace(pending.data, 'Backup imported'); setPending(null) }} />
      )}
      {erasing && (
        <ConfirmDialog
          title="Erase all uni-max data?"
          body={`Your courses (${data.courses.length}), tasks (${data.tasks.length}) and settings are removed from this browser. This cannot be undone.`}
          action="Erase data" onClose={() => setErasing(false)}
          onConfirm={() => { replace(emptyData(), 'All data erased'); setErasing(false) }} />
      )}
    </section>
  )
}
