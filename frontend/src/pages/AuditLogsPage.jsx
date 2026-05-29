import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

export default function AuditLogsPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({ username: '', action: '' })

  const fetchFiltered = useCallback(async () => {
    const params = {}
    if (filters.username) params.username = filters.username
    if (filters.action)   params.action   = filters.action
    try { setItems(await api.getActivity(params)) }
    catch (err) { console.error(err) }
    finally { setLoading(false) }
  }, [filters])

  useEffect(() => { fetchFiltered() }, [fetchFiltered])

  function exportCsv() {
    const headers = ['timestamp', 'username', 'action', 'target', 'ip']
    const rows = items.map((i) => headers.map((h) => `"${(i[h] || '').replace(/"/g, '""')}"`).join(','))
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `audit-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const inputCls = 'bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all'

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="rounded-2xl border border-white/10 p-4 flex flex-wrap gap-3"
        style={{ background: 'rgba(255,255,255,0.04)' }}>
        <input className={`${inputCls} flex-1 min-w-32`} placeholder="Filter by username…"
          value={filters.username} onChange={(e) => setFilters((f) => ({ ...f, username: e.target.value }))} />
        <input className={`${inputCls} flex-1 min-w-32`} placeholder="Filter by action…"
          value={filters.action} onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))} />
        <button onClick={() => setFilters({ username: '', action: '' })}
          className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-slate-200 border border-white/10 hover:bg-white/5 transition-all">
          Clear
        </button>
        <button onClick={exportCsv}
          className="px-4 py-2 rounded-xl text-sm font-medium bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 transition-all flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-white/10 overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Audit Logs</h3>
            <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">{items.length}</span>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-slate-600">
            <p className="text-sm">No logs match the current filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Timestamp', 'User', 'Action', 'Target', 'IP'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3 text-slate-500 text-xs font-mono whitespace-nowrap">
                      {new Date(item.timestamp).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-white font-medium text-xs">{item.username}</td>
                    <td className="px-5 py-3">
                      <span className="text-xs font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded">
                        {item.action}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-slate-400 text-xs truncate max-w-48">{item.target}</td>
                    <td className="px-5 py-3 text-slate-600 text-xs font-mono">{item.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
