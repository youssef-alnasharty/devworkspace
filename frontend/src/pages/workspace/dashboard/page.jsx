import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Doc from '../../../app/Doc.jsx'
import { auth } from '../../../lib/auth.js'
import { api } from '../../../lib/api.js'
import { loadHeader, toUITaskStatus, formatRelativeTime, fetchAllPages } from '../../../lib/helpers.js'
import shell from './body.html?raw'
import './dashboard.css'

const shortDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const day = value => Date.parse(new Date(value).toISOString().slice(0, 10))

function Due({ task }) {
  if (task.status === 'DONE') return <span className="due">✓</span>
  if (!Number.isFinite(Date.parse(task.due_at))) return <span className="due">—</span>
  const days = (day(task.due_at) - day(Date.now())) / 86400000
  const caption = days < 0 ? 'Overdue ' + -days + 'd' : days === 0 ? 'Today' :
    days === 1 ? 'Tomorrow' : days <= 7 ? 'In ' + days + ' days' : shortDate.format(new Date(task.due_at))
  return <span className={days < 0 ? 'due late' : 'due'}>{caption}</span>
}

async function getDashboard(org) {
  const base = '/organizations/' + encodeURIComponent(org)
  const list = path => api.get(base + path).then(r => r.items || [])
  const [projects, tasks, reviews, activity, clients] = await Promise.allSettled([
    list('/dashboard?limit=10'), list('/my-tasks?limit=5'), list('/reviews?status=OPEN&limit=5'),
    list('/notifications?limit=5'), fetchAllPages(base + '/clients')
  ])
  const active = projects.value || []
  const batches = await Promise.allSettled(active.slice(0,5).map(p =>
    list('/projects/' + encodeURIComponent(p.id) + '/milestones?status=OPEN&limit=10')))
  const milestones = batches.flatMap(r => r.value || [])
    .filter(m => m.title && Date.parse(m.due_at) >= day(Date.now()) && (!m.status || m.status === 'OPEN'))
    .sort((a,b) => Date.parse(a.due_at) - Date.parse(b.due_at)).slice(0,4)
  return {
    projects: active, tasks: tasks.value || [], reviews: reviews.value || [], activity: activity.value || [],
    clients: new Map((clients.value?.items || []).map(c => [c.id,c.name])), milestones,
    partial: [projects,tasks,reviews,activity,clients,...batches].some(r => r.status === 'rejected')
  }
}

function Projects({ projects, clients }) {
  if (!projects.length) return <a href="/workspace/projects">View projects</a>
  return projects.slice(0,5).map(p => {
    const progress = p.summary?.total ? 100 * p.summary.done / p.summary.total : p.progress
    const percent = Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : 0
    return <div className="pj" key={p.id}>
      <div><b><a className="lnk" style={{color:'inherit',textDecoration:'none'}} href={'/project/project?id='+encodeURIComponent(p.id)}>{p.name}</a></b>
      <small>{clients.get(p.client_id) || p.client_name || '—'} · {percent}%</small></div>
      <div className="bar"><i style={{width:percent+'%'}} /></div>
    </div>
  })
}

function Dashboard() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const toggle = document.getElementById('tog')
    const collapse = () => document.getElementById('app')?.classList.toggle('min')
    toggle?.addEventListener('click', collapse)
    let active = true
    loadHeader().catch(() => {})
    if (!auth.activeOrgId) setFailed(true)
    else getDashboard(auth.activeOrgId).then(result => { if (active) setData(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false; toggle?.removeEventListener('click', collapse) }
  }, [])
  if (failed) return <p role="alert">Dashboard unavailable. <a href="/workspace/dashboard">Retry</a></p>
  if (!data) return <p role="status">Loading dashboard…</p>
  const { projects, tasks, reviews, activity, milestones, clients } = data
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const name = auth.user?.name?.split(' ')[0] || 'there'
  const summary = tasks.length + (tasks.length === 1 ? ' task' : ' tasks') + ' on your list and ' +
    reviews.length + (reviews.length === 1 ? ' review' : ' reviews') + ' waiting on a decision.'
  return <>
    <div className="top"><div><h1>{greeting + ', ' + name}</h1>
      <p>{data.partial ? 'Some dashboard data is unavailable. Refresh to retry.' : summary}</p></div>
      <a className="btn lime" href="/workspace/projects#new">New project</a></div>
    <div className="grid"><div>
      <h2>Upcoming milestones</h2>
      <div className="ms">{milestones.length ? milestones.map(m =>
        <div key={m.id}><b>{m.title}</b><span>{shortDate.format(new Date(m.due_at))}</span></div>) :
        <span>No upcoming milestones</span>}</div>
      <h2>Your tasks</h2>
      {!tasks.length && <p>No tasks assigned to you right now.</p>}
      {tasks.map(t => <div className="tk" key={t.id}>
        <b>{t.title}</b><span className={t.status === 'IN_PROGRESS' ? 'pill go' : 'pill'}>{toUITaskStatus(t.status)}</span>
        <Due task={t}/><small>{projects.find(p => p.id === t.project_id)?.name || t.project_name || 'Project'}</small>
      </div>)}
      <h2 style={{marginTop:36}}>Your projects</h2>
      <Projects projects={projects} clients={clients}/>
    </div><div>
      <section className="rev"><h2>Waiting on a decision</h2><div className="n">{reviews.length}</div>
        <ul>{reviews.map(r => <li key={r.id}>{r.title || r.name || 'Deliverable Review'}
          <small>{r.version_number ? 'Version '+r.version_number : 'Latest'} · Deciding</small></li>)}
          {!reviews.length && <li>No reviews currently awaiting decision.</li>}</ul></section>
      <h2>Latest activity</h2>
      <ul className="act">{activity.map(n => <li key={n.id}>
        <time>{formatRelativeTime(n.occurred_at || n.created_at)}</time>{n.summary || n.title || n.body}</li>)}
        {!activity.length && <li>No recent activity recorded yet.</li>}</ul>
    </div></div>
  </>
}

// Doc owns the shared session guard, toolbar, language switch and role checks.
// Mount the React widgets only after Doc inserts the authorized shell.
class WorkspaceDashboard extends HTMLElement {
  connectedCallback() {
    this.root = createRoot(this)
    this.root.render(<Dashboard />)
  }
  disconnectedCallback() {
    const root = this.root
    queueMicrotask(() => root.unmount())
  }
}
if (!customElements.get('workspace-dashboard')) customElements.define('workspace-dashboard', WorkspaceDashboard)
createRoot(document.getElementById('root')).render(<Doc body={shell} />)
