const FILEBROWSER_URL = import.meta.env.VITE_FILEBROWSER_URL || 'http://192.168.25.140:8080'

export default function FilesPage() {
  return (
    <iframe
      src={FILEBROWSER_URL}
      className="w-full flex-1 border-0 rounded-2xl"
      style={{ minHeight: 'calc(100vh - 128px)' }}
      title="File Manager"
      allowFullScreen
    />
  )
}
