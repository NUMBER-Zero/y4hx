import { useEffect, useRef, useState } from 'react'
import { logsStreamUrl } from '../api'

export default function LogsStreamModal({ containerId, containerName, onClose }) {
  const [lines, setLines] = useState([])
  const [connected, setConnected] = useState(false)
  const bottomRef = useRef(null)
  const esRef = useRef(null)

  useEffect(() => {
    const es = new EventSource(logsStreamUrl(containerId))
    esRef.current = es

    es.onopen = () => setConnected(true)

    es.onmessage = (e) => {
      if (!e.data) return  // keepalive ping
      setLines((prev) => {
        const next = [...prev, e.data]
        return next.length > 500 ? next.slice(next.length - 500) : next
      })
    }

    es.onerror = () => {
      setConnected(false)
      es.close()
    }

    return () => es.close()
  }, [containerId])

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [lines])

  // Escape key
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function formatLine(line) {
    const tsMatch = line.match(/^(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\s(.*)$/)
    if (tsMatch) {
      return (
        <>
          <span className="text-slate-600">{tsMatch[1]} </span>
          <span className="text-green-300/80">{tsMatch[2] || ' '}</span>
        </>
      )
    }
    return <span className="text-green-300/80">{line || ' '}</span>
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-white/10 overflow-hidden flex flex-col"
        style={{ height: '85vh', background: '#060b14' }}
      >
        {/* Title bar */}
        <div
          className="flex items-center justify-between px-5 py-3 border-b border-white/5 shrink-0"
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
              <span className="text-slate-600"> — live logs</span>
            </span>
            <span className={`w-2 h-2 rounded-full ml-1 ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-500'}`} />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLines([])}
              className="text-xs text-slate-500 hover:text-slate-300 px-2 py-1 rounded transition-colors"
            >
              Clear
            </button>
            <button onClick={onClose} className="text-slate-600 hover:text-slate-300 transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Log body */}
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs leading-5">
          {lines.length === 0 && (
            <div className="flex items-center gap-2 text-slate-600">
              <div className="w-3 h-3 border border-slate-600 border-t-blue-400 rounded-full animate-spin" />
              Connecting…
            </div>
          )}
          {lines.map((line, i) => (
            <div key={i} className="whitespace-pre-wrap break-all">
              {formatLine(line)}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  )
}
