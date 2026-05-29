import { useEffect, useRef } from 'react'
import { Terminal } from 'xterm'
import { FitAddon } from 'xterm-addon-fit'
import { terminalWsUrl } from '../api'
import 'xterm/css/xterm.css'

export default function TerminalModal({ containerId, containerName, onClose }) {
  const mountRef = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
      theme: {
        background: '#060b14',
        foreground: '#e2e8f0',
        cursor: '#3b82f6',
        cursorAccent: '#0f172a',
        selectionBackground: 'rgba(59,130,246,0.25)',
        black: '#0f172a',
        red: '#ef4444',
        green: '#22c55e',
        yellow: '#f59e0b',
        blue: '#3b82f6',
        magenta: '#a855f7',
        cyan: '#06b6d4',
        white: '#e2e8f0',
        brightBlack: '#475569',
        brightRed: '#f87171',
        brightGreen: '#4ade80',
        brightYellow: '#fbbf24',
        brightBlue: '#60a5fa',
        brightMagenta: '#c084fc',
        brightCyan: '#22d3ee',
        brightWhite: '#f8fafc',
      },
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(mountRef.current)
    fitAddon.fit()

    const ws = new WebSocket(terminalWsUrl(containerId))
    ws.binaryType = 'arraybuffer'

    ws.onopen = () => {
      term.write(`\r\n\x1b[32m Connected to \x1b[1m${containerName}\x1b[0m\r\n\r\n`)
    }
    ws.onmessage = (e) => {
      if (e.data instanceof ArrayBuffer) {
        term.write(new Uint8Array(e.data))
      } else {
        term.write(e.data)
      }
    }
    ws.onclose = () => term.write('\r\n\x1b[33m Connection closed\x1b[0m\r\n')
    ws.onerror = () => term.write('\r\n\x1b[31m Connection error\x1b[0m\r\n')

    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(data)
    })

    const onResize = () => fitAddon.fit()
    window.addEventListener('resize', onResize)

    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
    window.addEventListener('keydown', onKey)

    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKey)
      ws.close()
      term.dispose()
    }
  }, [containerId, containerName])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border border-white/10 flex flex-col overflow-hidden"
        style={{ height: '80vh', background: '#060b14' }}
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
              <span className="text-slate-600"> — shell</span>
            </span>
          </div>
          <button onClick={onClose} className="text-slate-600 hover:text-slate-300 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* xterm mount point */}
        <div ref={mountRef} className="flex-1 p-2 overflow-hidden" />
      </div>
    </div>
  )
}
