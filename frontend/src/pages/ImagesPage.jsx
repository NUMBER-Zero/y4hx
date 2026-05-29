import { useState, useEffect, useCallback } from 'react'
import { api } from '../api'

function PullForm({ onPulled }) {
  const [image, setImage] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState(null) // { type: 'ok'|'err', text }

  async function handleSubmit(e) {
    e.preventDefault()
    setMsg(null)
    setLoading(true)
    try {
      const res = await api.pullImage(image.trim())
      setMsg({ type: 'ok', text: res.message })
      setImage('')
      onPulled()
    } catch (err) {
      setMsg({ type: 'err', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="rounded-2xl border border-white/10 p-5 mb-5"
      style={{ background: 'rgba(255,255,255,0.04)' }}
    >
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
        Pull Image
      </p>
      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={image}
          onChange={(e) => setImage(e.target.value)}
          placeholder="nginx:latest"
          required
          className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all"
        />
        <button
          type="submit"
          disabled={loading || !image.trim()}
          className="px-5 py-2.5 bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-white text-sm font-semibold rounded-xl transition-all whitespace-nowrap"
        >
          {loading ? 'Pulling…' : 'Pull'}
        </button>
      </form>
      {loading && (
        <p className="text-slate-500 text-xs mt-2">
          Downloading image — this may take a moment for large images…
        </p>
      )}
      {msg && (
        <p className={`text-xs mt-2 ${msg.type === 'ok' ? 'text-green-400' : 'text-red-400'}`}>
          {msg.text}
        </p>
      )}
    </div>
  )
}

export default function ImagesPage() {
  const [images, setImages] = useState([])
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [error, setError] = useState('')

  const fetchImages = useCallback(async () => {
    try {
      const data = await api.getImages()
      setImages(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchImages()
  }, [fetchImages])

  async function handleDelete(id, tag) {
    if (!window.confirm(`Remove image "${tag}"?\nContainers using it must be stopped first.`)) return
    setDeleting(id)
    try {
      await api.removeImage(id)
      await fetchImages()
    } catch (err) {
      alert(`Error: ${err.message}`)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div>
      <PullForm onPulled={fetchImages} />

      <div
        className="rounded-2xl border border-white/10 overflow-hidden"
        style={{ background: 'rgba(255,255,255,0.03)' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <h3 className="text-white font-semibold text-sm">Local Images</h3>
            <span className="text-[11px] font-medium bg-white/10 text-slate-400 px-2 py-0.5 rounded-full">
              {images.length}
            </span>
          </div>
          <button
            onClick={fetchImages}
            className="flex items-center gap-1.5 text-slate-500 hover:text-slate-300 text-xs transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <p className="text-red-400 text-sm px-5 py-8">{error}</p>
        ) : images.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-slate-600">
            <svg className="w-10 h-10 mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="text-sm">No images found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/5">
                  {['Tag', 'ID', 'Size', 'Created', 'Actions'].map((h) => (
                    <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {images.map((img, i) => (
                  <tr
                    key={img.id}
                    className={`border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors ${
                      i === images.length - 1 ? 'border-0' : ''
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        {img.tags.map((t) => (
                          <span key={t} className="text-white font-mono text-xs">{t}</span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-slate-500 font-mono text-xs">{img.short_id}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-slate-300 text-xs">
                        {img.size_mb >= 1000
                          ? `${(img.size_mb / 1024).toFixed(2)} GB`
                          : `${img.size_mb} MB`}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-slate-500 text-xs">{img.created}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        onClick={() => handleDelete(img.id, img.tags[0])}
                        disabled={!!deleting}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all disabled:opacity-40"
                      >
                        {deleting === img.id ? (
                          <svg className="animate-spin w-3 h-3" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                        ) : null}
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
