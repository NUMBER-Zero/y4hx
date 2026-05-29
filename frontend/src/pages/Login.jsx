import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api'

function Spinner() {
  return (
    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  )
}

function ErrorBox({ msg }) {
  return (
    <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
      <svg className="w-4 h-4 text-red-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <span className="text-red-400 text-sm">{msg}</span>
    </div>
  )
}

// ── TOTP screen ───────────────────────────────────────────────────────────────

function TotpScreen({ tempToken, onSuccess }) {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await api.verify2fa(tempToken, code)
      localStorage.setItem('token', data.access_token)
      onSuccess()
    } catch (err) {
      setError(err.message || 'Invalid code')
      setCode('')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="rounded-2xl border border-white/10 p-8"
      style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)' }}
    >
      <div className="flex flex-col items-center mb-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
        </div>
        <h2 className="text-white font-semibold text-lg">Two-Factor Auth</h2>
        <p className="text-slate-500 text-sm mt-1 text-center">Enter the 6-digit code from your authenticator app</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="000000"
          required
          autoFocus
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-center text-2xl font-mono tracking-[0.5em] placeholder-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all"
        />

        {error && <ErrorBox msg={error} />}

        <button
          type="submit"
          disabled={loading || code.length !== 6}
          className="w-full bg-blue-500 hover:bg-blue-600 active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-all hover:shadow-lg hover:shadow-blue-500/20"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner /> Verifying…
            </span>
          ) : 'Verify'}
        </button>
      </form>
    </div>
  )
}

// ── Main login screen ─────────────────────────────────────────────────────────

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [tempToken, setTempToken] = useState(null)
  const navigate = useNavigate()

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await api.login(username, password)
      if (data.requires_2fa) {
        setTempToken(data.temp_token)
      } else {
        localStorage.setItem('token', data.access_token)
        navigate('/')
      }
    } catch (err) {
      setError(err.message || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ background: 'var(--app-bg)' }}>
      {/* Grid background */}
      <div
        className="fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(rgba(59,130,246,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.15) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-500/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30">
              <span className="text-white font-bold tracking-tight">y4</span>
            </div>
            <span className="text-3xl font-bold text-white tracking-tight">hx</span>
          </div>
          <p className="text-slate-500 text-sm">Docker Management Dashboard</p>
        </div>

        {tempToken ? (
          <TotpScreen tempToken={tempToken} onSuccess={() => navigate('/')} />
        ) : (
          <div
            className="rounded-2xl border border-white/10 p-8"
            style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(20px)' }}
          >
            <h2 className="text-white font-semibold text-lg mb-6">Sign in</h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="johndoe"
                  required
                  autoFocus
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all"
                />
              </div>

              {error && <ErrorBox msg={error} />}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-500 hover:bg-blue-600 active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 rounded-xl transition-all hover:shadow-lg hover:shadow-blue-500/20 mt-2"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Spinner /> Authenticating…
                  </span>
                ) : 'Sign in'}
              </button>
            </form>
          </div>
        )}

        <p className="text-center text-slate-700 text-xs mt-6">
          Secured via LDAP · y4hx v2.0
        </p>
      </div>
    </div>
  )
}
