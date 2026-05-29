import { useState } from 'react'
import { api } from '../api'

const APPS = [
  {
    id: 'nginx',
    name: 'Nginx',
    description: 'High-performance web server and reverse proxy',
    icon: '🌐',
    image: 'nginx:latest',
    containerName: 'nginx-app',
    portMapping: '8081:80',
    environment: {},
  },
  {
    id: 'mysql',
    name: 'MySQL 8',
    description: 'Open-source relational database management system',
    icon: '🗄️',
    image: 'mysql:8',
    containerName: 'mysql-app',
    portMapping: '3306:3306',
    environment: { MYSQL_ROOT_PASSWORD: 'root123' },
  },
  {
    id: 'wordpress',
    name: 'WordPress',
    description: 'Popular CMS for blogs and websites',
    icon: '📝',
    image: 'wordpress:latest',
    containerName: 'wordpress-app',
    portMapping: '8082:80',
    environment: {},
  },
  {
    id: 'grafana',
    name: 'Grafana',
    description: 'Open-source monitoring and analytics dashboards',
    icon: '📊',
    image: 'grafana/grafana',
    containerName: 'grafana-app',
    portMapping: '3001:3000',
    environment: {},
  },
  {
    id: 'redis',
    name: 'Redis',
    description: 'In-memory key-value store and cache',
    icon: '⚡',
    image: 'redis:alpine',
    containerName: 'redis-app',
    portMapping: '6379:6379',
    environment: {},
  },
  {
    id: 'adminer',
    name: 'Adminer',
    description: 'Full-featured database management UI in one file',
    icon: '🔧',
    image: 'adminer',
    containerName: 'adminer-app',
    portMapping: '8083:8080',
    environment: {},
  },
]

function Toast({ message, type, onDismiss }) {
  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl border text-sm font-medium shadow-2xl transition-all ${
        type === 'ok'
          ? 'bg-green-500/10 border-green-500/30 text-green-400'
          : 'bg-red-500/10 border-red-500/30 text-red-400'
      }`}
    >
      <span>{message}</span>
      <button onClick={onDismiss} className="opacity-50 hover:opacity-100 text-lg leading-none">
        ×
      </button>
    </div>
  )
}

function AppCard({ app }) {
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState(null)

  async function handleInstall() {
    setLoading(true)
    setToast(null)
    try {
      await api.appStoreDeploy({
        image: app.image,
        name: app.containerName,
        port_mapping: app.portMapping,
        environment: app.environment,
      })
      setToast({ type: 'ok', message: `${app.name} deployed successfully!` })
    } catch (err) {
      setToast({ type: 'err', message: err.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onDismiss={() => setToast(null)}
        />
      )}
      <div
        className="rounded-2xl border border-white/10 p-5 flex flex-col gap-4 hover:border-white/20 transition-all duration-200"
        style={{ background: 'rgba(255,255,255,0.04)' }}
      >
        <div className="flex items-start gap-4">
          <div className="text-3xl w-12 h-12 flex items-center justify-center rounded-xl bg-white/5 border border-white/10 shrink-0">
            {app.icon}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-white font-semibold text-sm">{app.name}</h3>
            <p className="text-slate-500 text-xs mt-0.5 leading-relaxed">{app.description}</p>
          </div>
        </div>

        {/* Config details */}
        <div className="space-y-1.5 text-xs font-mono">
          <div className="flex items-center gap-2">
            <span className="text-slate-600 w-12 shrink-0">image</span>
            <span className="text-slate-400 truncate">{app.image}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-600 w-12 shrink-0">port</span>
            <span className="text-slate-400">{app.portMapping}</span>
          </div>
          {Object.keys(app.environment).length > 0 && (
            <div className="flex items-start gap-2">
              <span className="text-slate-600 w-12 shrink-0">env</span>
              <span className="text-slate-500 truncate">
                {Object.keys(app.environment).join(', ')}
              </span>
            </div>
          )}
        </div>

        <button
          onClick={handleInstall}
          disabled={loading}
          className="w-full bg-blue-500 hover:bg-blue-600 active:scale-[0.98] disabled:opacity-40 text-white text-xs font-semibold py-2.5 rounded-xl transition-all duration-150 hover:shadow-lg hover:shadow-blue-500/20"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Deploying…
            </span>
          ) : (
            'Install'
          )}
        </button>
      </div>
    </>
  )
}

export default function AppStorePage() {
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {APPS.map((app) => (
          <AppCard key={app.id} app={app} />
        ))}
      </div>
    </div>
  )
}
