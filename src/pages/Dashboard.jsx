import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getMySubscriptions, searchApis, getMyUsage } from '../services/api';
import StatCard from '../components/common/StatCard';
import Badge from '../components/common/Badge';
import { BookOpen, CreditCard, Activity, PlusCircle, ArrowRight, Zap, TrendingUp } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const [subs, setSubs] = useState([]);
  const [myApis, setMyApis] = useState({ totalElements: 0 });
  const [usage, setUsage] = useState({ totalElements: 0 });
  const [loading, setLoading] = useState(true);

  const location = useLocation();

  useEffect(() => {
    const load = async () => {
      try {
        const [s, a] = await Promise.allSettled([
          getMySubscriptions(),
          searchApis({ size: 1, visibility: 'PUBLIC' }),
        ]);
        if (s.status === 'fulfilled') setSubs(s.value.data || []);
        if (a.status === 'fulfilled') setMyApis(a.value.data);
      } finally { setLoading(false); }
    };
    load();
  }, [location.key]);

  const activeSubs = subs.filter(s => s.status === 'ACTIVE').length;
  const name = user?.name || user?.email?.split('@')[0] || 'Developer';

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-2xl p-6 shadow-lg shadow-indigo-100">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center">
            <Zap size={26} className="text-white" />
          </div>
          <div>
            <h2 className="text-white text-2xl font-bold">Welcome back, {name}!</h2>
            <p className="text-indigo-100 text-sm mt-0.5">Here's what's happening with your APIs today.</p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={BookOpen} label="APIs in Catalog" value={myApis?.totalElements ?? '—'} color="violet" />
        <StatCard icon={CreditCard} label="Active Subscriptions" value={activeSubs} color="emerald" />
        <StatCard icon={Activity} label="Total Subscriptions" value={subs.length} color="indigo" />
        <StatCard icon={TrendingUp} label="API Calls Today" value="—" color="amber" trend="Usage tracking enabled" />
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-gray-900 font-semibold text-base mb-4">Quick Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { to: '/my-apis', icon: PlusCircle, label: 'Publish New API', desc: 'Share your API with developers', iconCls: 'bg-indigo-50 text-indigo-600' },
            { to: '/catalog', icon: BookOpen, label: 'Browse Catalog', desc: 'Discover and subscribe to APIs', iconCls: 'bg-blue-50 text-blue-600' },
            { to: '/usage', icon: Activity, label: 'View Analytics', desc: 'Monitor your API usage', iconCls: 'bg-emerald-50 text-emerald-600' },
          ].map(({ to, icon: Icon, label, desc, iconCls }) => (
            <Link key={to} to={to}
              className="group bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-md rounded-2xl p-5 transition-all">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${iconCls}`}>
                <Icon size={20} />
              </div>
              <p className="text-gray-900 font-semibold text-sm">{label}</p>
              <p className="text-gray-500 text-xs mt-1">{desc}</p>
              <ArrowRight size={14} className="text-gray-300 group-hover:text-indigo-500 mt-3 transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Subscriptions */}
      {subs.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-gray-900 font-semibold text-base">Recent Subscriptions</h3>
            <Link to="/subscriptions" className="text-indigo-600 hover:text-indigo-700 text-sm flex items-center gap-1 font-medium">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="text-left text-gray-500 font-medium px-5 py-3">API ID</th>
                  <th className="text-left text-gray-500 font-medium px-5 py-3">Plan</th>
                  <th className="text-left text-gray-500 font-medium px-5 py-3">Status</th>
                  <th className="text-left text-gray-500 font-medium px-5 py-3">Expires</th>
                </tr>
              </thead>
              <tbody>
                {subs.slice(0, 5).map(s => (
                  <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 text-gray-900 font-mono font-medium">API-{s.apiId}</td>
                    <td className="px-5 py-3 text-gray-600">{s.planName || s.subscriptionType || '—'}</td>
                    <td className="px-5 py-3">
                      <Badge label={s.status}
                        color={s.status === 'ACTIVE' ? 'green' : s.status === 'CANCELLED' ? 'red' : 'yellow'} />
                    </td>
                    <td className="px-5 py-3 text-gray-500">{s.endDate || 'No expiry'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
