function Card({ label, value, sub, accent }) {
  const accentMap = {
    blue: 'text-blue-400 bg-blue-400/10',
    green: 'text-green-400 bg-green-400/10',
    red: 'text-red-400 bg-red-400/10',
    amber: 'text-amber-400 bg-amber-400/10',
    purple: 'text-purple-400 bg-purple-400/10',
  }

  return (
    <div
      className="rounded-2xl border border-white/10 p-5 hover:border-white/20 transition-all duration-200"
      style={{ background: 'rgba(255,255,255,0.04)', backdropFilter: 'blur(12px)' }}
    >
      <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-3">{label}</p>
      <p className={`text-2xl font-bold ${accentMap[accent].split(' ')[0]}`}>{value}</p>
      {sub && <p className="text-slate-600 text-xs mt-1">{sub}</p>}
    </div>
  )
}

export default function StatsCards({ stats, total, running, stopped }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      <Card label="Total Containers" value={total} accent="blue" />
      <Card label="Running" value={running} accent="green" />
      <Card label="Stopped" value={stopped} accent="red" />
      <Card
        label="CPU"
        value={`${stats.cpu_percent}%`}
        accent="amber"
      />
      <Card
        label="RAM"
        value={`${stats.ram_percent}%`}
        sub={`${stats.ram_used_gb} / ${stats.ram_total_gb} GB`}
        accent="purple"
      />
    </div>
  )
}
