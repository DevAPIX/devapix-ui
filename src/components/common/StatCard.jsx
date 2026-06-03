export default function StatCard({ icon: Icon, label, value, color = 'violet', trend }) {
  const colors = {
    violet: { wrap: 'bg-white border-gray-200', icon: 'bg-indigo-50 text-indigo-600', val: 'text-gray-900' },
    indigo: { wrap: 'bg-white border-gray-200', icon: 'bg-blue-50 text-blue-600', val: 'text-gray-900' },
    emerald: { wrap: 'bg-white border-gray-200', icon: 'bg-emerald-50 text-emerald-600', val: 'text-gray-900' },
    amber: { wrap: 'bg-white border-gray-200', icon: 'bg-amber-50 text-amber-600', val: 'text-gray-900' },
    rose: { wrap: 'bg-white border-gray-200', icon: 'bg-rose-50 text-rose-600', val: 'text-gray-900' },
  };
  const c = colors[color] || colors.violet;
  return (
    <div className={`${c.wrap} border rounded-2xl p-5 shadow-sm`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-gray-500 text-sm font-medium">{label}</span>
        {Icon && (
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.icon}`}>
            <Icon size={18} />
          </div>
        )}
      </div>
      <p className={`${c.val} text-2xl font-bold`}>{value ?? '—'}</p>
      {trend && <p className="text-gray-400 text-xs mt-1">{trend}</p>}
    </div>
  );
}
