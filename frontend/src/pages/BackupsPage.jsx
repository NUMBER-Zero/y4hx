import { useCallback, useEffect, useState } from 'react'
import { api, downloadBackup } from '../api'

export default function BackupsPage({ containers = [] }) {
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(true)
  const [backingUp, setBackingUp] = useState(null)
  const [restoring, setRestoring] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [downloading, setDownloading] = useState(null)
  const [selectedContainer, setSelectedContainer] = useState('')
  const [msg, setMsg] = useState(null)

  const fetchBackups = useCallback(async () => {
    try { setBackups(await api.getBackups()) }
    catch (err) { console.error(err) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchBackups() }, [fetchBackups])

  async function handleBackup() {
    if (!selectedContainer) return
    setBackingUp(selectedContainer)
    setMsg(null)
    try {
      const res = await api.backupContainer(selectedContainer)
      setMsg({ type: 'ok', text: res.message })
      fetchBackups()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setBackingUp(null)
    }
  }

  async function handleDownload(filename) {
    setDownloading(filename)
    try {
      await downloadBackup(filename)
    } catch (err) {
      alert(err.message)
    } finally {
      setDownloading(null)
    }
  }

  async function handleRestore(filename) {
    const imageName = window.prompt(`Import as image name:`, filename.replace('.tar', '').replace(/_\d{8}_\d{6}$/, ''))
    if (!imageName) return
    setRestoring(filename)
    try {
      const res = await api.restoreBackup({ filename, image_name: imageName })
      setMsg({ type: 'ok', text: res.message })
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setRestoring(null)
    }
  }

  async function handleDelete(filename) {
    if (!window.confirm(`Delete backup "${filename}"?`)) return
    setDeleting(filename)
    try {
      await api.deleteBackup(filename)
      fetchBackups()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Backup action */}
      <div className="rounded-2xl border border-white/10 p-5" style={{ background: 'rgba(255,255,255,0.04)' }}>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Create Backup</p>
        <div className="flex gap-3">
          <select
            value={selectedContainer}
            onChange={(e) => setSelectedContainer(e.target.value)}
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
          >
            <option value="">Select container to backup…</option>
            {containers.map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.status})</option>
            ))}
          </select>
          <button
            onClick={handleBackup}
            disabled={!selectedContainer || !!backingUp}
            className="px-5 py-2.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-all"
          >
            {backingUp ? 'Exporting…' : 'Backup'}
          </button>
        </div>
        {msg && (
          <div className={`mt-3 rounded-xl px-4 py-3 text-sm border ${msg.type === 'ok' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
            {msg.text}
          </div>
        )}
      </div>

      {/* Backups list */}
      <div className="rounded-2xl border border-white/10 overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Saved Backups</h3>
            <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">{backups.length}</span>
          </div>
          <button onClick={fetchBackups}
            className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 transition-colors">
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
        ) : backups.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-slate-600">
            <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            <p className="text-sm">No backups yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Filename', 'Size', 'Created', 'Actions'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.filename} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3.5 text-white font-mono text-xs">{b.filename}</td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">{b.size_mb} MB</td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">
                      {new Date(b.created).toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <button onClick={() => handleDownload(b.filename)}
                          disabled={downloading === b.filename}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-all disabled:opacity-40">
                          {downloading === b.filename ? '…' : 'Download'}
                        </button>
                        <button onClick={() => handleRestore(b.filename)}
                          disabled={restoring === b.filename}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-green-500/10 hover:bg-green-500/20 text-green-400 transition-all disabled:opacity-40">
                          {restoring === b.filename ? '…' : 'Restore'}
                        </button>
                        <button onClick={() => handleDelete(b.filename)}
                          disabled={deleting === b.filename}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40">
                          {deleting === b.filename ? '…' : 'Delete'}
                        </button>
                      </div>
                    </td>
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
