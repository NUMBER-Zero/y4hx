import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

const EVENT_STYLES = {
  started:   'bg-green-500/10 text-green-400 border-green-500/20',
  restarted: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  stopped:   'bg-red-500/10 text-red-400 border-red-500/20',
  start:     'bg-green-500/10 text-green-400 border-green-500/20',
  stop:      'bg-red-500/10 text-red-400 border-red-500/20',
  restart:   'bg-amber-500/10 text-amber-400 border-amber-500/20',
}

function EventDot({ type }) {
  const colors = {
    started: 'bg-green-400', restarted: 'bg-amber-400', stopped: 'bg-red-500',
    start: 'bg-green-400', stop: 'bg-red-500', restart: 'bg-amber-400',
  }
  return <span className={`w-2 h-2 rounded-full shrink-0 ${colors[type] || 'bg-slate-500'}`} />
}

export default function EventsPage() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)

  const fetch = useCallback(async () => {
    try {
      setEvents(await api.getEvents())
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch()
    const id = setInterval(fetch, 10000)
    return () => clearInterval(id)
  }, [fetch])

  return (
    <div className="rounded-2xl border border-white/10 overflow-hidden"
      style={{ background: 'rgba(255,255,255,0.03)' }}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <h3 className="text-white font-semibold text-sm">Health Events</h3>
          <span className="text-[11px] bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">
            {events.length}
          </span>
        </div>
        <button onClick={fetch}
          className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 transition-colors">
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
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-slate-600">
          <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <p className="text-sm">No events recorded yet</p>
          <p className="text-xs mt-1 opacity-60">Events appear when containers start, stop, or are auto-restarted</p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {events.map((ev) => (
            <div key={ev.id} className="flex items-start gap-4 px-5 py-3.5 hover:bg-white/[0.02] transition-colors">
              <EventDot type={ev.event} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-white text-sm font-medium">{ev.container}</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${EVENT_STYLES[ev.event] || 'bg-slate-500/10 text-slate-400 border-slate-500/20'}`}>
                    {ev.event}
                  </span>
                </div>
                {ev.detail && (
                  <p className="text-xs text-slate-500 mt-0.5">{ev.detail}</p>
                )}
              </div>
              <span className="text-xs text-slate-600 shrink-0 font-mono">
                {new Date(ev.timestamp).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
