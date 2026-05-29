import { useEffect, useState } from 'react'
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { api } from '../api'

function ChartCard({ title, data, dataKey, color, unit = '%' }) {
  return (
    <div className="rounded-2xl border border-white/10 p-4" style={{ background: 'rgba(255,255,255,0.04)' }}>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{title}</p>
      {data.length === 0 ? (
        <div className="h-36 flex items-center justify-center text-slate-600 text-sm">
          Collecting data…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={140}>
          <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis
              dataKey="ts"
              tick={{ fill: '#475569', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[0, 100]}
              tick={{ fill: '#475569', fontSize: 10 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}${unit}`}
            />
            <Tooltip
              contentStyle={{
                background: '#0f172a',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                fontSize: '11px',
                color: '#e2e8f0',
              }}
              formatter={(v) => [`${v}${unit}`, title]}
              labelFormatter={(l) => `Time: ${l}`}
            />
            <Line
              type="monotone"
              dataKey={dataKey}
              stroke={color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, fill: color }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}

export default function StatsModal({ containerId, containerName, onClose }) {
  const [history, setHistory] = useState([])
  const [current, setCurrent] = useState(null)

  function formatHistory(raw) {
    return raw.map((p) => ({
      ts: p.timestamp.slice(11, 19),
      cpu_percent: p.cpu_percent,
      memory_percent: p.memory_percent,
    }))
  }

  async function fetchAll() {
    const [hist, cur] = await Promise.allSettled([
      api.getContainerStatsHistory(containerId),
      api.getContainerStats(containerId),
    ])
    if (hist.status === 'fulfilled') setHistory(formatHistory(hist.value))
    if (cur.status === 'fulfilled') setCurrent(cur.value)
  }

  useEffect(() => {
    fetchAll()
    const id = setInterval(fetchAll, 5000)
    return () => clearInterval(id)
  }, [containerId])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-3xl rounded-2xl border border-white/10 overflow-hidden flex flex-col"
        style={{ background: '#0d1629' }}
      >
        {/* Title bar */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 shrink-0"
          style={{ background: '#080e1e' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500/70" />
              <span className="w-3 h-3 rounded-full bg-amber-500/70" />
              <span className="w-3 h-3 rounded-full bg-green-500/70" />
            </div>
            <span className="text-slate-400 font-mono text-xs">
              {containerName}
              <span className="text-slate-600"> — resource usage (5 min)</span>
            </span>
          </div>
          <button onClick={onClose} className="text-slate-600 hover:text-slate-300 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Current values */}
          {current && (
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'CPU', value: `${current.cpu_percent}%`, color: 'text-blue-400' },
                { label: 'Memory', value: `${current.memory_percent}%`, color: 'text-violet-400' },
                { label: 'RAM Used', value: `${(current.memory_usage / (1024**2)).toFixed(0)} MB`, color: 'text-cyan-400' },
              ].map((s) => (
                <div key={s.label}
                  className="rounded-xl border border-white/10 p-3 text-center"
                  style={{ background: 'rgba(255,255,255,0.04)' }}
                >
                  <p className="text-[11px] text-slate-500 uppercase tracking-wider">{s.label}</p>
                  <p className={`text-xl font-bold mt-0.5 ${s.color}`}>{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <ChartCard title="CPU %" data={history} dataKey="cpu_percent" color="#3b82f6" />
          <ChartCard title="Memory %" data={history} dataKey="memory_percent" color="#8b5cf6" />
        </div>
      </div>
    </div>
  )
}
