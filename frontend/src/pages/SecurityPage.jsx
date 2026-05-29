import { useEffect, useState } from 'react'
import { api } from '../api'

export default function SecurityPage() {
  const [status, setStatus] = useState(null)
  const [qr, setQr] = useState(null)
  const [secret, setSecret] = useState(null)
  const [loading, setLoading] = useState(true)
  const [setupLoading, setSetupLoading] = useState(false)
  const [disabling, setDisabling] = useState(false)
  const [msg, setMsg] = useState(null)

  async function fetchStatus() {
    try {
      const s = await api.get2faStatus()
      setStatus(s.enabled)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchStatus() }, [])

  async function handleSetup() {
    setSetupLoading(true)
    setMsg(null)
    try {
      const data = await api.setup2fa()
      setQr(data.qr_code)
      setSecret(data.secret)
      setStatus(true)
      setMsg({ type: 'ok', text: '2FA enabled! Scan the QR code with your authenticator app.' })
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setSetupLoading(false)
    }
  }

  async function handleDisable() {
    if (!window.confirm('Disable two-factor authentication? Your account will be less secure.')) return
    setDisabling(true)
    setMsg(null)
    try {
      await api.disable2fa()
      setStatus(false)
      setQr(null)
      setSecret(null)
      setMsg({ type: 'ok', text: '2FA disabled.' })
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setDisabling(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="max-w-lg space-y-5">
      {/* Status card */}
      <div className="rounded-2xl border border-white/10 p-6" style={{ background: 'rgba(255,255,255,0.04)' }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-white font-semibold">Two-Factor Authentication</h3>
            <p className="text-slate-500 text-sm mt-0.5">TOTP via Google Authenticator or compatible app</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
            status
              ? 'bg-green-500/10 text-green-400 border-green-500/20'
              : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
          }`}>
            {status ? (
              <><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />Enabled</>
            ) : 'Disabled'}
          </span>
        </div>

        {msg && (
          <div className={`mb-4 rounded-xl px-4 py-3 text-sm border ${msg.type === 'ok' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
            {msg.text}
          </div>
        )}

        {!status ? (
          <button onClick={handleSetup} disabled={setupLoading}
            className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold py-2.5 rounded-xl transition-all">
            {setupLoading ? 'Generating…' : 'Enable 2FA'}
          </button>
        ) : (
          <button onClick={handleDisable} disabled={disabling}
            className="w-full bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40 text-red-400 text-sm font-semibold py-2.5 rounded-xl border border-red-500/20 transition-all">
            {disabling ? 'Disabling…' : 'Disable 2FA'}
          </button>
        )}
      </div>

      {/* QR code */}
      {qr && (
        <div className="rounded-2xl border border-white/10 p-6" style={{ background: 'rgba(255,255,255,0.04)' }}>
          <h4 className="text-white font-semibold mb-1">Scan QR Code</h4>
          <p className="text-slate-500 text-sm mb-4">
            Open Google Authenticator (or Authy) and scan this code. It will only appear once.
          </p>
          <div className="flex justify-center">
            <img src={qr} alt="2FA QR code" className="w-48 h-48 rounded-xl" />
          </div>

          {secret && (
            <div className="mt-4">
              <p className="text-xs text-slate-500 mb-1">Manual entry key:</p>
              <code className="block bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white font-mono tracking-widest text-center">
                {secret}
              </code>
            </div>
          )}

          <div className="mt-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <p className="text-amber-400 text-xs">
              Save this key securely. If you lose access to your authenticator, you won't be able to log in.
            </p>
          </div>
        </div>
      )}

      {/* Info */}
      <div className="rounded-2xl border border-white/10 p-5" style={{ background: 'rgba(255,255,255,0.04)' }}>
        <h4 className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">How it works</h4>
        <ul className="space-y-2 text-sm text-slate-500">
          <li className="flex gap-2"><span className="text-blue-400">1.</span>Enable 2FA above and scan the QR code</li>
          <li className="flex gap-2"><span className="text-blue-400">2.</span>On your next login, enter your LDAP password as usual</li>
          <li className="flex gap-2"><span className="text-blue-400">3.</span>You'll be prompted for the 6-digit code from your app</li>
          <li className="flex gap-2"><span className="text-blue-400">4.</span>Codes rotate every 30 seconds</li>
        </ul>
      </div>
    </div>
  )
}
