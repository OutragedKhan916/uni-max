import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import CourseBar from './components/CourseBar'
import { useStore } from './lib/store'
import CalendarPage from './pages/CalendarPage'
import CourseDetail from './pages/CourseDetail'
import Courses from './pages/Courses'
import GpaPage from './pages/GpaPage'
import SettingsPage from './pages/SettingsPage'
import Tasks from './pages/Tasks'
import Today from './pages/Today'

const NAV = [
  ['/', 'Today'],
  ['/tasks', 'Tasks'],
  ['/courses', 'Courses'],
  ['/gpa', 'GPA'],
  ['/calendar', 'Calendar'],
  ['/settings', 'Settings'],
]

export default function App() {
  const { problem } = useStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('theme', next) } catch { /* storage unavailable */ }
  }

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
    const section = NAV.find(([to]) => to !== '/' && pathname.startsWith(to))?.[1] ?? 'Today'
    document.title = `${section} · uni-max`
  }, [pathname])

  return (
    <div className="app">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        Skip to content
      </a>
      <header className="sidebar" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
        <Link to="/" className="brand">
          <img src="./icon.svg" alt="" width="24" height="24" />
          uni-max
        </Link>
        <button className="btn menu-toggle" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>
          {open ? 'Close menu' : 'Open menu'}
        </button>
        <nav id="nav" aria-label="Main" className={open ? 'open' : ''}>
          {NAV.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}>
              {label}
            </NavLink>
          ))}
        </nav>
        <button className="btn theme-toggle" onClick={toggleTheme}>
          {theme === 'dark' ? 'Use light mode' : 'Use dark mode'}
        </button>
      </header>
      <main id="main" tabIndex={-1}>
        <div className="page">
          {problem && <p className="notice error" role="alert">{problem}</p>}
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:id" element={<CourseDetail />} />
            <Route path="/gpa" element={<GpaPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<><h1>Page not found</h1><p><Link to="/">Go to Today</Link></p></>} />
          </Routes>
        </div>
        <CourseBar />
      </main>
    </div>
  )
}
