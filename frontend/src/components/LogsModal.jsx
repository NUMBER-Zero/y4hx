import { useState, useEffect, useRef } from 'react'
import { api } from '../api'

export default function LogsModal({ containerId, containerName, onClose }) {
  const [logs, setLogs] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const bottomRef = useRef(null)

  useEffect(() => {
    api
      .getLogs(containerId)
      .then((data) => {
        setLogs(data.logs || '')
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [containerId])

  // Auto-scroll to bottom once logs load
  useEffect(() => {
    if (logs) {
      bottomRef.current?.scrollIntoView({ behavior: 'instant' })
    }
  }, [logs])

  // Close on Escape
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const lines = logs.split('\n')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-white/10 overflow-hidden flex flex-col"
        style={{ maxHeight: '80vh', background: '#060b14' }}
      >
        {/* Terminal title bar */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 shrink-0"
          style={{ background: '#080e1e' }}
        >
          <div className="flex items-center gap-3">
            {/* macOS-style dots */}
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500/70" />
              <span className="w-3 h-3 rounded-full bg-amber-500/70" />
              <span className="w-3 h-3 rounded-full bg-green-500/70" />
            </div>
            <span className="text-slate-400 font-mono text-xs">
              {containerName}
              <span className="text-slate-600"> — last 100 lines</span>
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-600 hover:text-slate-300 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Log body */}
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs leading-5">
          {loading && (
            <div className="flex items-center gap-2 text-slate-500">
              <div className="w-3.5 h-3.5 border border-slate-600 border-t-blue-400 rounded-full animate-spin" />
              Fetching logs…
            </div>
          )}

          {error && (
            <p className="text-red-400">{error}</p>
          )}

          {!loading && !error && lines.length === 0 && (
            <p className="text-slate-600">No output.</p>
          )}

          {!loading && !error && lines.map((line, i) => {
            // Dim the timestamp prefix (everything up to the first space after the timestamp)
            const tsMatch = line.match(/^(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s(.*)$/)
            if (tsMatch) {
              return (
                <div key={i} className="whitespace-pre-wrap break-all">
                  <span className="text-slate-600">{tsMatch[1]} </span>
                  <span className="text-green-300/80">{tsMatch[2] || ' '}</span>
                </div>
              )
            }
            return (
              <div key={i} className="text-green-300/80 whitespace-pre-wrap break-all">
                {line || ' '}
              </div>
            )
          })}

          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  )
}
