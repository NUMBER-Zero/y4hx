import { useState } from 'react'
import { api } from '../api'
import LogsStreamModal from './LogsStreamModal'
import StatsModal from './StatsModal'
import TerminalModal from './TerminalModal'

function Spinner() {
  return (
    <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

function StatBadge({ value, suffix, warn = 50, danger = 80 }) {
  const n = parseFloat(value) || 0
  const cls =
    n >= danger  ? 'bg-red-500/10 text-red-400 border-red-500/20' :
    n >= warn    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                   'bg-green-500/10 text-green-400 border-green-500/20'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono border ${cls}`}>
      {value}{suffix}
    </span>
  )
}

function ContainerRow({ c, stats, busy, onAct, onLogs, onTerminal, onStats }) {
  const s = stats?.[c.id]
  return (
    <tr className="border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors last:border-0">
      <td className="px-5 py-3.5">
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${c.status === 'running' ? 'bg-green-400' : 'bg-slate-600'}`} />
          <span className="text-white font-medium">{c.name}</span>
          <span className="text-slate-700 text-xs font-mono hidden sm:inline">{c.id}</span>
        </div>
      </td>

      <td className="px-5 py-3.5">
        <span className="text-slate-300 font-mono text-xs">{c.image}</span>
      </td>

      <td className="px-5 py-3.5">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
          c.status === 'running'
            ? 'bg-green-400/10 text-green-400 border-green-400/20'
            : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
        }`}>
          {c.status === 'running' && (
            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
          )}
          {c.status}
        </span>
      </td>

      <td className="px-5 py-3.5">
        <span className="text-slate-500 font-mono text-xs">{c.ports}</span>
      </td>

      <td className="px-5 py-3.5">
        {s ? (
          <div className="flex items-center gap-1.5 flex-wrap">
            <StatBadge value={s.cpu_pct.toFixed(1)} suffix="%" />
            <StatBadge value={s.mem_mb.toFixed(0)} suffix="MB" warn={500} danger={1000} />
          </div>
        ) : (
          <span className="text-slate-700 text-xs">—</span>
        )}
      </td>

      <td className="px-5 py-3.5">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onLogs(c)}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-all"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Logs
          </button>

          {c.status === 'running' && (
            <button
              onClick={() => onStats(c)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 transition-all"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Stats
            </button>
          )}

          {c.status === 'running' && (
            <button
              onClick={() => onTerminal(c)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 transition-all"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              Term
            </button>
          )}

          {c.status !== 'running' ? (
            <button
              onClick={() => onAct('start', c.id, c.name)}
              disabled={!!busy}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-green-500/10 hover:bg-green-500/20 text-green-400 transition-all disabled:opacity-40"
            >
              {busy === `start-${c.id}` ? <Spinner /> : null}
              Start
            </button>
          ) : (
            <button
              onClick={() => onAct('stop', c.id, c.name)}
              disabled={!!busy}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-all disabled:opacity-40"
            >
              {busy === `stop-${c.id}` ? <Spinner /> : null}
              Stop
            </button>
          )}

          <button
            onClick={() => onAct('remove', c.id, c.name)}
            disabled={!!busy}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40"
          >
            {busy === `remove-${c.id}` ? <Spinner /> : null}
            Remove
          </button>
        </div>
      </td>
    </tr>
  )
}

const COLS = ['Name', 'Image', 'Status', 'Ports', 'Stats', 'Actions']

function TableHead() {
  return (
    <thead>
      <tr className="border-b border-white/5">
        {COLS.map((h) => (
          <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
            {h}
          </th>
        ))}
      </tr>
    </thead>
  )
}

function GroupSection({ name, rows, stats, busy, onAct, onLogs, onTerminal, onStats }) {
  const [open, setOpen] = useState(true)
  const running = rows.filter((r) => r.status === 'running').length
  return (
    <>
      <tr
        className="border-b border-white/5 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        <td colSpan={6} className="px-5 py-2.5">
          <div className="flex items-center gap-2">
            <svg
              className={`w-3.5 h-3.5 text-slate-500 transition-transform ${open ? 'rotate-90' : ''}`}
              fill="none" stroke="currentColor" viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span className="text-slate-400 font-semibold text-xs tracking-wide">{name}</span>
            <span className="text-[11px] bg-white/5 text-slate-500 px-1.5 py-0.5 rounded-full">
              {running}/{rows.length}
            </span>
          </div>
        </td>
      </tr>
      {open && rows.map((c) => (
        <ContainerRow
          key={c.id}
          c={c}
          stats={stats}
          busy={busy}
          onAct={onAct}
          onLogs={onLogs}
          onTerminal={onTerminal}
          onStats={onStats}
        />
      ))}
    </>
  )
}

export default function ContainersTable({ containers, containerStats, loading, onRefresh }) {
  const [busy, setBusy] = useState(null)
  const [logsTarget, setLogsTarget] = useState(null)
  const [terminalTarget, setTerminalTarget] = useState(null)
  const [statsTarget, setStatsTarget] = useState(null)

  async function act(action, id, name) {
    if (action === 'remove') {
      if (!window.confirm(`Remove container "${name}"?\nThis cannot be undone.`)) return
    }
    setBusy(`${action}-${id}`)
    try {
      if (action === 'start') await api.startContainer(id)
      else if (action === 'stop') await api.stopContainer(id)
      else if (action === 'remove') await api.removeContainer(id)
      await onRefresh()
    } catch (err) {
      alert(`Error: ${err.message}`)
    } finally {
      setBusy(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // Separate compose groups from standalone containers
  const groups = {}
  const standalone = []
  for (const c of containers) {
    if (c.compose_project) {
      if (!groups[c.compose_project]) groups[c.compose_project] = []
      groups[c.compose_project].push(c)
    } else {
      standalone.push(c)
    }
  }
  const hasGroups = Object.keys(groups).length > 0

  const rowProps = {
    stats: containerStats,
    busy,
    onAct: act,
    onLogs:     (c) => setLogsTarget({ id: c.id, name: c.name }),
    onTerminal: (c) => setTerminalTarget({ id: c.id, name: c.name }),
    onStats:    (c) => setStatsTarget({ id: c.id, name: c.name }),
  }

  return (
    <>
      {logsTarget && (
        <LogsStreamModal
          containerId={logsTarget.id}
          containerName={logsTarget.name}
          onClose={() => setLogsTarget(null)}
        />
      )}
      {terminalTarget && (
        <TerminalModal
          containerId={terminalTarget.id}
          containerName={terminalTarget.name}
          onClose={() => setTerminalTarget(null)}
        />
      )}
      {statsTarget && (
        <StatsModal
          containerId={statsTarget.id}
          containerName={statsTarget.name}
          onClose={() => setStatsTarget(null)}
        />
      )}

      <div
        className="rounded-2xl border border-white/10 overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.03)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Containers</h3>
            <span className="text-[11px] font-medium bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">
              {containers.length}
            </span>
          </div>
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 text-xs transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>

        {containers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-600">
            <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <p className="text-sm">No containers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TableHead />
              <tbody>
                {Object.entries(groups).map(([name, rows]) => (
                  <GroupSection key={name} name={name} rows={rows} {...rowProps} />
                ))}
                {hasGroups && standalone.length > 0 && (
                  <GroupSection name="standalone" rows={standalone} {...rowProps} />
                )}
                {!hasGroups && standalone.map((c) => (
                  <ContainerRow key={c.id} c={c} {...rowProps} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
