import { dueLabel, todayKey } from '../lib/date'
import { useStore } from '../lib/store'
import type { Task } from '../lib/types'

export default function TaskTable({ tasks, onOpen, caption }: { tasks: Task[]; onOpen: (task: Task) => void; caption: string }) {
  const { data, update } = useStore()
  const toggle = (id: string) => update((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))
  return (
    <div className="table-scroll">
      <table className="tasks">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr><th scope="col">Done</th><th scope="col">Task</th><th scope="col">Due</th><th scope="col">Course</th><th scope="col">Type</th></tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.id} className={task.done ? 'done' : ''}>
              <td>
                <label className="check">
                  <input type="checkbox" checked={task.done} onChange={() => toggle(task.id)} />
                  <span className="sr-only">Mark “{task.title}” as done</span>
                </label>
              </td>
              <td className="primary-cell"><button className="row-link" onClick={() => onOpen(task)}>{task.title}</button></td>
              <td className={!task.done && task.due && task.due < todayKey() ? 'overdue' : ''}>{dueLabel(task.due, task.done)}</td>
              <td>{data.courses.find((c) => c.id === task.courseId)?.code ?? '—'}</td>
              <td>{task.kind === 'homework' ? 'Homework' : 'To-do'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
