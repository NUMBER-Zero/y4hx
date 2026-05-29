import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

function timeSince(isoString) {
  const diff = Date.now() - new Date(isoString).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState(null)

  const myToken = localStorage.getItem('token')
  const myHash = myToken
    ? Array.from(
        new Uint8Array(
          new TextEncoder().encode(myToken)
        ).slice(0, 8)
      ).map((b) => b.toString(16).padStart(2, '0')).join('')
    : null

  const fetchSessions = useCallback(async () => {
    try { setSessions(await api.getSessions()) }
    catch (err) { console.error(err) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    fetchSessions()
    const id = setInterval(fetchSessions, 30000)
    return () => clearInterval(id)
  }, [fetchSessions])

  async function handleRevoke(hash) {
    if (!window.confirm('Revoke this session?')) return
    setRevoking(hash)
    try {
      await api.revokeSession(hash)
      fetchSessions()
    } catch (err) {
      alert(err.message)
    } finally {
      setRevoking(null)
    }
  }

  return (
    <div className="rounded-2xl border border-white/10 overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <h3 className="text-white font-semibold text-sm">Active Sessions</h3>
          <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">{sessions.length}</span>
        </div>
        <button onClick={fetchSessions} className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 transition-colors">
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="flex flex-col items-center py-14 text-slate-600">
          <p className="text-sm">No active sessions</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                {['User', 'IP Address', 'Logged in', 'Last active', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => {
                const isCurrent = myHash && s.token_hash.startsWith(myHash.slice(0, 6))
                return (
                  <tr key={s.token_hash} className={`border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors ${isCurrent ? 'bg-blue-500/5' : ''}`}>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{s.username}</span>
                        {isCurrent && (
                          <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded font-semibold">YOU</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{s.ip}</td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">{timeSince(s.login_time)}</td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">{timeSince(s.last_active)}</td>
                    <td className="px-5 py-3.5">
                      {!isCurrent && (
                        <button
                          onClick={() => handleRevoke(s.token_hash)}
                          disabled={revoking === s.token_hash}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40"
                        >
                          {revoking === s.token_hash ? '…' : 'Revoke'}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
