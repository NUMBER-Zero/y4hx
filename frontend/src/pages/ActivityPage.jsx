import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

const ACTION_STYLES = {
  login:           { cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20',   icon: '🔑' },
  deploy:          { cls: 'bg-green-500/10 text-green-400 border-green-500/20', icon: '🚀' },
  appstore_deploy: { cls: 'bg-green-500/10 text-green-400 border-green-500/20', icon: '📦' },
  deploy_stack:    { cls: 'bg-green-500/10 text-green-400 border-green-500/20', icon: '📚' },
  deploy_template: { cls: 'bg-green-500/10 text-green-400 border-green-500/20', icon: '📋' },
  start:           { cls: 'bg-green-500/10 text-green-400 border-green-500/20', icon: '▶' },
  stop:            { cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: '⏹' },
  restart:         { cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20', icon: '🔄' },
  remove:          { cls: 'bg-red-500/10 text-red-400 border-red-500/20',       icon: '🗑' },
  remove_stack:    { cls: 'bg-red-500/10 text-red-400 border-red-500/20',       icon: '🗑' },
  pull:            { cls: 'bg-violet-500/10 text-violet-400 border-violet-500/20', icon: '⬇' },
  create_network:  { cls: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',    icon: '🌐' },
  backup:          { cls: 'bg-slate-500/10 text-slate-400 border-slate-500/20', icon: '💾' },
  restore_backup:  { cls: 'bg-slate-500/10 text-slate-400 border-slate-500/20', icon: '♻' },
}

function ActionBadge({ action }) {
  const s = ACTION_STYLES[action] || { cls: 'bg-slate-500/10 text-slate-400 border-slate-500/20', icon: '•' }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${s.cls}`}>
      <span>{s.icon}</span>
      {action.replace(/_/g, ' ')}
    </span>
  )
}

export default function ActivityPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    try { setItems(await api.getActivity()) }
    catch (err) { console.error(err) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    fetch()
    const id = setInterval(fetch, 10000)
    return () => clearInterval(id)
  }, [fetch])

  return (
    <div className="rounded-2xl border border-white/10 overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <h3 className="text-white font-semibold text-sm">Activity Feed</h3>
          <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">{items.length}</span>
        </div>
        <button onClick={fetch} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-slate-600">
          <p className="text-sm">No activity recorded yet</p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 px-5 py-3 hover:bg-white/[0.02] transition-colors">
              <div className="flex-1 min-w-0 flex flex-wrap items-center gap-2">
                <span className="text-white text-sm font-medium">{item.username}</span>
                <ActionBadge action={item.action} />
                <span className="text-slate-400 text-xs truncate">{item.target}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-slate-600 font-mono hidden sm:inline">{item.ip}</span>
                <span className="text-xs text-slate-600 font-mono">
                  {new Date(item.timestamp).toLocaleTimeString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
