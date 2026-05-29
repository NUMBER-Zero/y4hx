import { useState } from 'react'
import { api } from '../api'

export default function DeployForm({ onDeployed }) {
  const [form, setForm] = useState({ image: '', container_name: '', port_mapping: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)
    try {
      const result = await api.deployContainer(form)
      setSuccess(`Deployed successfully — ID: ${result.id}`)
      setForm({ image: '', container_name: '', port_mapping: '' })
      setTimeout(() => onDeployed(), 1800)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-lg">
      <div
        className="rounded-2xl border border-white/10 p-6"
        style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)' }}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field
            label="Docker Image"
            name="image"
            value={form.image}
            onChange={handleChange}
            placeholder="nginx:latest"
            required
            hint="The image to pull and run"
          />
          <Field
            label="Container Name"
            name="container_name"
            value={form.container_name}
            onChange={handleChange}
            placeholder="my-nginx"
            hint="Optional — Docker assigns one if blank"
          />
          <Field
            label="Port Mapping"
            name="port_mapping"
            value={form.port_mapping}
            onChange={handleChange}
            placeholder="8080:80"
            hint="host_port:container_port — leave blank to skip"
          />

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          {success && (
            <div className="bg-green-500/10 border border-green-500/20 rounded-xl px-4 py-3">
              <p className="text-green-400 text-sm">{success}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !form.image}
            className="w-full bg-blue-500 hover:bg-blue-600 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-all duration-150 hover:shadow-lg hover:shadow-blue-500/20"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Deploying…
              </span>
            ) : (
              'Deploy Container'
            )}
          </button>
        </form>
      </div>
    </div>
  )
}

function Field({ label, name, value, onChange, placeholder, required, hint }) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
        {label}
      </label>
      <input
        type="text"
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all"
      />
      {hint && <p className="text-slate-600 text-xs mt-1">{hint}</p>}
    </div>
  )
}
