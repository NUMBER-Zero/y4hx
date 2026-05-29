import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import StatsCards from '../components/StatsCards'
import ContainersTable from '../components/ContainersTable'
import DeployForm from '../components/DeployForm'
import ImagesPage from './ImagesPage'
import NetworksPage from './NetworksPage'
import FilesPage from './FilesPage'
import AppStorePage from './AppStorePage'
import StacksPage from './StacksPage'
import EventsPage from './EventsPage'
import SchedulerPage from './SchedulerPage'
import TemplatesPage from './TemplatesPage'
import BackupsPage from './BackupsPage'
import ActivityPage from './ActivityPage'
import AuditLogsPage from './AuditLogsPage'
import SessionsPage from './SessionsPage'
import SecurityPage from './SecurityPage'
import { api } from '../api'

function StatBar({ label, value, color }) {
  const colors = { blue: 'bg-blue-500', purple: 'bg-purple-500', amber: 'bg-amber-500' }
  return (
    <div className="rounded-2xl border p-6 transition-colors"
      style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
      <p className="text-slate-400 text-xs font-medium uppercase tracking-wider">{label}</p>
      <p className="text-4xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{value}</p>
      <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden mt-4">
        <div
          className={`h-full rounded-full transition-all duration-700 ${colors[color]}`}
          style={{ width: `${Math.min(parseFloat(value), 100)}%` }}
        />
      </div>
    </div>
  )
}

const TAB_META = {
  containers: { title: 'Containers',    sub: 'Manage your Docker containers' },
  images:     { title: 'Images',        sub: 'Browse, pull, and remove Docker images' },
  networks:   { title: 'Networks',      sub: 'Create and manage Docker networks' },
  stacks:     { title: 'Stacks',        sub: 'Deploy and manage Compose stacks' },
  appstore:   { title: 'App Store',     sub: 'One-click deploy popular applications' },
  templates:  { title: 'Templates',     sub: 'Saved container configurations' },
  scheduler:  { title: 'Scheduler',     sub: 'Schedule container start, stop, and restart' },
  deploy:     { title: 'Deploy',        sub: 'Launch a new container from an image' },
  stats:      { title: 'System Stats',  sub: 'Host resource utilization' },
  events:     { title: 'Events',        sub: 'Container health events and auto-restarts' },
  activity:   { title: 'Activity',      sub: 'All user and system actions' },
  sessions:   { title: 'Sessions',      sub: 'Active login sessions' },
  auditlogs:  { title: 'Audit Logs',    sub: 'Searchable and exportable audit trail' },
  security:   { title: 'Security',      sub: 'Two-factor authentication (TOTP)' },
  backups:    { title: 'Backups',       sub: 'Container filesystem backups' },
  files:      { title: 'Files',         sub: 'File manager' },
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('containers')
  const [containers, setContainers] = useState([])
  const [containerStats, setContainerStats] = useState({})
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const containersRef = useRef([])
  containersRef.current = containers

  const fetchData = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([api.getContainers(), api.getStats()])
      setContainers(c)
      setStats(s)
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    const id = setInterval(fetchData, 10000)
    return () => clearInterval(id)
  }, [fetchData])

  // Single bulk stats poll every 10 seconds — reads from backend cache, no Docker calls
  useEffect(() => {
    let cancelled = false
    async function pollStats() {
      try {
        const map = await api.getAllContainerStats()
        if (!cancelled) setContainerStats(map)
      } catch { /* ignore */ }
    }
    pollStats()
    const id = setInterval(pollStats, 10000)
    return () => { cancelled = true; clearInterval(id) }
  }, [])

  function handleLogout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const running = containers.filter((c) => c.status === 'running').length
  const stopped = containers.length - running
  const { title, sub } = TAB_META[activeTab] ?? TAB_META.containers
  const showStats = stats && ['containers', 'deploy', 'stats'].includes(activeTab)
  const fullHeight = activeTab === 'files'

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--app-bg)' }}>
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} onLogout={handleLogout} />

      <main className="flex-1 overflow-y-auto pt-14 md:pt-0">
        <div className={`mx-auto px-4 sm:px-6 py-6 sm:py-8 ${fullHeight ? 'h-full flex flex-col' : 'max-w-7xl'}`}>
          {/* Page header */}
          <div className="mb-6">
            <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{title}</h1>
            <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>{sub}</p>
          </div>

          {/* Stats cards */}
          {showStats && (
            <div className="mb-6">
              <StatsCards stats={stats} total={containers.length} running={running} stopped={stopped} />
            </div>
          )}

          {/* Tab content */}
          {activeTab === 'containers' && (
            <ContainersTable containers={containers} containerStats={containerStats}
              loading={loading} onRefresh={fetchData} />
          )}
          {activeTab === 'images'    && <ImagesPage />}
          {activeTab === 'networks'  && <NetworksPage />}
          {activeTab === 'stacks'    && <StacksPage />}
          {activeTab === 'appstore'  && <AppStorePage />}
          {activeTab === 'templates' && <TemplatesPage containers={containers} />}
          {activeTab === 'scheduler' && <SchedulerPage containers={containers} />}
          {activeTab === 'deploy'    && (
            <DeployForm onDeployed={() => { fetchData(); setActiveTab('containers') }} />
          )}
          {activeTab === 'events'    && <EventsPage />}
          {activeTab === 'activity'  && <ActivityPage />}
          {activeTab === 'sessions'  && <SessionsPage />}
          {activeTab === 'auditlogs' && <AuditLogsPage />}
          {activeTab === 'security'  && <SecurityPage />}
          {activeTab === 'backups'   && <BackupsPage containers={containers} />}
          {activeTab === 'files'     && <FilesPage />}

          {activeTab === 'stats' && stats && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <StatBar label="CPU Usage"  value={`${stats.cpu_percent}%`}  color="blue" />
              <StatBar label="RAM Usage"  value={`${stats.ram_percent}%`}  color="purple" />
              <StatBar label="Disk Usage" value={`${stats.disk_percent}%`} color="amber" />
              {[
                { label: 'Memory', used: stats.ram_used_gb,  total: stats.ram_total_gb,  unit: 'GB' },
                { label: 'Disk',   used: stats.disk_used_gb, total: stats.disk_total_gb, unit: 'GB' },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border p-5 transition-colors"
                  style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                  <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">
                    {item.label} Detail
                  </p>
                  <p className="text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {item.used}
                    <span className="text-slate-500 font-normal text-sm"> / {item.total} {item.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
