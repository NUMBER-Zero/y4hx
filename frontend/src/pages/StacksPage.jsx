import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'

const EXAMPLE_YAML = `services:
  web:
    image: nginx:latest
    ports:
      - "8090:80"
  db:
    image: redis:alpine
    ports:
      - "6380:6379"`

function StatusBadge({ status }) {
  const map = {
    running: 'bg-green-400/10 text-green-400 border-green-400/20',
    partial:  'bg-amber-400/10 text-amber-400 border-amber-400/20',
    stopped:  'bg-slate-500/10 text-slate-400 border-slate-500/20',
  }
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${map[status] || map.stopped}`}>
      {status === 'running' && <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />}
      {status}
    </span>
  )
}

export default function StacksPage() {
  const [stacks, setStacks] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [form, setForm] = useState({ name: '', yaml: '' })
  const [deploying, setDeploying] = useState(false)
  const [msg, setMsg] = useState(null)

  const fetchStacks = useCallback(async () => {
    try {
      setStacks(await api.getStacks())
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchStacks() }, [fetchStacks])

  async function handleDeploy(e) {
    e.preventDefault()
    setMsg(null)
    setDeploying(true)
    try {
      const res = await api.deployStack({ name: form.name, compose_yaml: form.yaml })
      setMsg({ type: 'ok', text: `${res.message} — services: ${res.services.join(', ')}` })
      setForm({ name: '', yaml: '' })
      fetchStacks()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setDeploying(false)
    }
  }

  async function handleRemove(name) {
    if (!window.confirm(`Remove stack "${name}" and all its containers?`)) return
    setDeleting(name)
    try {
      await api.removeStack(name)
      fetchStacks()
    } catch (err) {
      alert(`Error: ${err.message}`)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Deploy form */}
      <div
        className="rounded-2xl border border-white/10 p-5"
        style={{ background: 'rgba(255,255,255,0.04)' }}
      >
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">
          Deploy Compose Stack
        </p>
        <form onSubmit={handleDeploy} className="space-y-3">
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Stack name (e.g. my-stack)"
            required
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
          />
          <textarea
            value={form.yaml}
            onChange={(e) => setForm((f) => ({ ...f, yaml: e.target.value }))}
            placeholder={EXAMPLE_YAML}
            required
            rows={10}
            spellCheck={false}
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-xs font-mono placeholder-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all resize-none leading-5"
          />

          {msg && (
            <div className={`rounded-xl px-4 py-3 text-sm border ${
              msg.type === 'ok'
                ? 'bg-green-500/10 border-green-500/20 text-green-400'
                : 'bg-red-500/10 border-red-500/20 text-red-400'
            }`}>
              {msg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={deploying}
            className="w-full bg-blue-500 hover:bg-blue-600 active:scale-[0.98] disabled:opacity-40 text-white text-sm font-semibold py-2.5 rounded-xl transition-all hover:shadow-lg hover:shadow-blue-500/20"
          >
            {deploying ? 'Deploying…' : 'Deploy Stack'}
          </button>
        </form>
      </div>

      {/* Running stacks table */}
      <div
        className="rounded-2xl border border-white/10 overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.03)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Running Stacks</h3>
            <span className="text-[11px] font-medium bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">
              {stacks.length}
            </span>
          </div>
          <button
            onClick={fetchStacks}
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 text-xs transition-colors"
          >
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
        ) : stacks.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-slate-600">
            <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p className="text-sm">No compose stacks found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Stack', 'Services', 'Containers', 'Status', 'Actions'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stacks.map((s, i) => (
                  <tr
                    key={s.name}
                    className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors ${
                      i === stacks.length - 1 ? 'border-0' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5 text-white font-medium">{s.name}</td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">{s.services}</td>
                    <td className="px-5 py-3.5 text-slate-400 text-xs">
                      {s.running}/{s.total} running
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleRemove(s.name)}
                        disabled={!!deleting}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40"
                      >
                        {deleting === s.name ? (
                          <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                        ) : null}
                        Remove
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
