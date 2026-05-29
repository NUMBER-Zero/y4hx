import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

const CRON_PRESETS = [
  { label: 'Every hour',          value: '0 * * * *' },
  { label: 'Daily at midnight',   value: '0 0 * * *' },
  { label: 'Daily at noon',       value: '0 12 * * *' },
  { label: 'Weekly (Sun midnight)', value: '0 0 * * 0' },
  { label: 'Every 6 hours',       value: '0 */6 * * *' },
]

export default function SchedulerPage({ containers = [] }) {
  const [schedules, setSchedules] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [form, setForm] = useState({ name: '', container_id: '', action: 'restart', cron: '0 0 * * *' })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)

  const fetchSchedules = useCallback(async () => {
    try {
      setSchedules(await api.getSchedules())
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSchedules() }, [fetchSchedules])

  async function handleCreate(e) {
    e.preventDefault()
    setMsg(null)
    setSaving(true)
    try {
      await api.createSchedule(form)
      setMsg({ type: 'ok', text: `Schedule "${form.name}" created` })
      setForm({ name: '', container_id: '', action: 'restart', cron: '0 0 * * *' })
      fetchSchedules()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete schedule "${name}"?`)) return
    setDeleting(id)
    try {
      await api.deleteSchedule(id)
      fetchSchedules()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeleting(null)
    }
  }

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all'

  return (
    <div className="space-y-5">
      {/* Create form */}
      <div className="rounded-2xl border border-white/10 p-5" style={{ background: 'rgba(255,255,255,0.04)' }}>
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">New Schedule</p>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input className={inputCls} placeholder="Schedule name" required
              value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            <select className={inputCls} required value={form.container_id}
              onChange={(e) => setForm((f) => ({ ...f, container_id: e.target.value }))}>
              <option value="">Select container…</option>
              {containers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select className={inputCls} value={form.action}
              onChange={(e) => setForm((f) => ({ ...f, action: e.target.value }))}>
              <option value="start">Start</option>
              <option value="stop">Stop</option>
              <option value="restart">Restart</option>
            </select>
            <div className="flex gap-2">
              <input className={`${inputCls} flex-1`} placeholder="Cron (e.g. 0 * * * *)" required
                value={form.cron} onChange={(e) => setForm((f) => ({ ...f, cron: e.target.value }))} />
              <select
                className="bg-white/5 border border-white/10 rounded-xl px-2 text-slate-400 text-xs focus:outline-none"
                onChange={(e) => e.target.value && setForm((f) => ({ ...f, cron: e.target.value }))}
                value=""
              >
                <option value="">Preset…</option>
                {CRON_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          {msg && (
            <div className={`rounded-xl px-4 py-3 text-sm border ${msg.type === 'ok' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
              {msg.text}
            </div>
          )}

          <button type="submit" disabled={saving}
            className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold py-2.5 rounded-xl transition-all">
            {saving ? 'Saving…' : 'Create Schedule'}
          </button>
        </form>
      </div>

      {/* Schedules table */}
      <div className="rounded-2xl border border-white/10 overflow-hidden" style={{ background: 'rgba(255,255,255,0.03)' }}>
        <div className="px-5 py-4 border-b border-white/5 flex items-center gap-2">
          <h3 className="text-white font-semibold text-sm">Active Schedules</h3>
          <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">{schedules.length}</span>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : schedules.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-slate-600">
            <p className="text-sm">No schedules configured</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Name', 'Container', 'Action', 'Cron', 'Next Run', ''].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id} className="border-b border-white/[0.04] last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className="px-5 py-3.5 text-white font-medium">{s.name}</td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs font-mono">{s.container_id.slice(0, 8)}</td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        s.action === 'start' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                        s.action === 'stop'  ? 'bg-red-500/10 text-red-400 border-red-500/20' :
                                               'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>{s.action}</span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-400 font-mono text-xs">{s.cron}</td>
                    <td className="px-5 py-3.5 text-slate-500 text-xs">
                      {s.next_run ? new Date(s.next_run).toLocaleString() : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <button onClick={() => handleDelete(s.id, s.name)} disabled={!!deleting}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40">
                        {deleting === s.id ? '…' : 'Delete'}
                      </button>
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
