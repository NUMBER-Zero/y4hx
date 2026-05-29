import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'

function TemplateCard({ tpl, onDeploy, onDelete, deploying, deleting }) {
  return (
    <div className="rounded-2xl border border-white/10 p-5 flex flex-col gap-3 hover:border-white/20 transition-all"
      style={{ background: 'rgba(255,255,255,0.04)' }}>
      <div>
        <h3 className="text-white font-semibold text-sm">{tpl.name}</h3>
        {tpl.description && <p className="text-slate-500 text-xs mt-0.5">{tpl.description}</p>}
      </div>

      <div className="space-y-1 text-xs font-mono">
        <div className="flex gap-2">
          <span className="text-slate-600 w-12 shrink-0">image</span>
          <span className="text-slate-400 truncate">{tpl.image}</span>
        </div>
        {tpl.port_mapping && (
          <div className="flex gap-2">
            <span className="text-slate-600 w-12 shrink-0">port</span>
            <span className="text-slate-400">{tpl.port_mapping}</span>
          </div>
        )}
        {tpl.environment && Object.keys(tpl.environment).length > 0 && (
          <div className="flex gap-2">
            <span className="text-slate-600 w-12 shrink-0">env</span>
            <span className="text-slate-500 truncate">{Object.keys(tpl.environment).join(', ')}</span>
          </div>
        )}
        <div className="flex gap-2">
          <span className="text-slate-600 w-12 shrink-0">by</span>
          <span className="text-slate-500">{tpl.created_by}</span>
        </div>
      </div>

      <div className="flex gap-2 mt-auto">
        <button onClick={() => onDeploy(tpl.id)} disabled={deploying === tpl.id || !!deleting}
          className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-xs font-semibold py-2 rounded-xl transition-all">
          {deploying === tpl.id ? 'Deploying…' : 'Deploy'}
        </button>
        <button onClick={() => onDelete(tpl.id, tpl.name)} disabled={!!deleting}
          className="px-3 py-2 rounded-xl text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40">
          {deleting === tpl.id ? '…' : 'Delete'}
        </button>
      </div>
    </div>
  )
}

export default function TemplatesPage({ containers = [] }) {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [deploying, setDeploying] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', image: '', port_mapping: '', description: '' })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)

  const fetchTemplates = useCallback(async () => {
    try { setTemplates(await api.getTemplates()) }
    catch (err) { console.error(err) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchTemplates() }, [fetchTemplates])

  async function handleCreate(e) {
    e.preventDefault()
    setSaving(true)
    setMsg(null)
    try {
      await api.createTemplate(form)
      setMsg({ type: 'ok', text: `Template "${form.name}" saved` })
      setForm({ name: '', image: '', port_mapping: '', description: '' })
      setShowForm(false)
      fetchTemplates()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleDeploy(id) {
    setDeploying(id)
    try {
      await api.deployTemplate(id)
      setMsg({ type: 'ok', text: 'Template deployed successfully' })
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setDeploying(null)
    }
  }

  async function handleDelete(id, name) {
    if (!window.confirm(`Delete template "${name}"?`)) return
    setDeleting(id)
    try {
      await api.deleteTemplate(id)
      fetchTemplates()
    } catch (err) {
      alert(err.message)
    } finally {
      setDeleting(null)
    }
  }

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-all'

  return (
    <div className="space-y-5">
      {/* Header + create button */}
      <div className="flex items-center justify-between">
        <div />
        <button onClick={() => setShowForm((s) => !s)}
          className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-all">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Template
        </button>
      </div>

      {/* Create form */}
      {showForm && (
        <div className="rounded-2xl border border-white/10 p-5" style={{ background: 'rgba(255,255,255,0.04)' }}>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Create Template</p>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input className={inputCls} placeholder="Template name" required
                value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              <input className={inputCls} placeholder="Image (e.g. nginx:latest)" required
                value={form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} />
              <input className={inputCls} placeholder="Port mapping (e.g. 8080:80)"
                value={form.port_mapping} onChange={(e) => setForm((f) => ({ ...f, port_mapping: e.target.value }))} />
              <input className={inputCls} placeholder="Description (optional)"
                value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            {msg && (
              <div className={`rounded-xl px-4 py-3 text-sm border ${msg.type === 'ok' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                {msg.text}
              </div>
            )}
            <div className="flex gap-2">
              <button type="submit" disabled={saving}
                className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold py-2.5 rounded-xl transition-all">
                {saving ? 'Saving…' : 'Save Template'}
              </button>
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-xl text-sm text-slate-400 hover:text-slate-200 border border-white/10 hover:bg-white/5 transition-all">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {msg && !showForm && (
        <div className={`rounded-xl px-4 py-3 text-sm border ${msg.type === 'ok' ? 'bg-green-500/10 border-green-500/20 text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {msg.text}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-slate-600">
          <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
              d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 8a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm12 0a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
          </svg>
          <p className="text-sm">No templates saved yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <TemplateCard key={tpl.id} tpl={tpl}
              onDeploy={handleDeploy} onDelete={handleDelete}
              deploying={deploying} deleting={deleting} />
          ))}
        </div>
      )}
    </div>
  )
}
