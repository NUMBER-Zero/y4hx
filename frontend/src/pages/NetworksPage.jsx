import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'

const DRIVERS = ['bridge', 'overlay', 'host', 'macvlan', 'none']

function CreateForm({ onCreated }) {
  const [form, setForm] = useState({ name: '', driver: 'bridge' })
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    setMsg(null)
    setLoading(true)
    try {
      const res = await api.createNetwork(form)
      setMsg({ type: 'ok', text: res.message })
      setForm({ name: '', driver: 'bridge' })
      onCreated()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="rounded-2xl border border-white/10 p-5 mb-5"
      style={{ background: 'rgba(255,255,255,0.04)' }}
    >
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
        Create Network
      </p>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder="my-network"
          required
          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all"
        />
        <select
          value={form.driver}
          onChange={(e) => setForm((f) => ({ ...f, driver: e.target.value }))}
          className="bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
          style={{ background: '#0f172a' }}
        >
          {DRIVERS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <button
          type="submit"
          disabled={loading || !form.name.trim()}
          className="px-5 py-2.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap"
        >
          {loading ? 'Creating…' : 'Create'}
        </button>
      </form>
      {msg && (
        <p className={`text-xs mt-2 ${msg.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
          {msg.text}
        </p>
      )}
    </div>
  )
}

export default function NetworksPage() {
  const [networks, setNetworks] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')

  const fetchNetworks = useCallback(async () => {
    try {
      const data = await api.getNetworks()
      setNetworks(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNetworks()
  }, [fetchNetworks])

  async function handleDelete(id, name) {
    if (!window.confirm(`Remove network "${name}"?\nDisconnect all containers first.`)) return
    setDeleting(id)
    try {
      await api.removeNetwork(id)
      await fetchNetworks()
    } catch (err) {
      alert(`Error: ${err.message}`)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <CreateForm onCreated={fetchNetworks} />

      <div
        className="rounded-2xl border border-white/10 overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.03)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Networks</h3>
            <span className="text-[11px] font-medium bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">
              {networks.length}
            </span>
          </div>
          <button
            onClick={fetchNetworks}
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
          <div className="flex justify-center py-16">
            <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <p className="text-red-400 text-sm px-5 py-8">{error}</p>
        ) : networks.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-slate-600">
            <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-sm">No networks found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Name', 'Driver', 'Subnet', 'Containers', 'Actions'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {networks.map((net, i) => (
                  <tr
                    key={net.id}
                    className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors ${
                      i === networks.length - 1 ? 'border-0' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-white font-medium">{net.name}</span>
                        <span className="text-slate-700 text-xs font-mono">{net.id}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {net.driver}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-slate-400 font-mono text-xs">{net.subnet}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      {net.containers.length === 0 ? (
                        <span className="text-slate-600 text-xs">none</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {net.containers.map((c) => (
                            <span
                              key={c}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 text-slate-400 border border-white/10"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleDelete(net.id, net.name)}
                        disabled={!!deleting}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40"
                      >
                        {deleting === net.id ? (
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
