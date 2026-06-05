import { useEffect, useState } from 'react';
import { getMySubscriptions, getUsageByApiKey, getUsageStats, getUsageByApiId, searchApis } from '../services/api';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import Badge from '../components/common/Badge';
import StatCard from '../components/common/StatCard';
import { Activity, TrendingUp, CheckCircle, XCircle, BarChart2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs shadow-lg">
      <p className="text-gray-500 mb-1">{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{ color: p.color }} className="font-semibold">{p.name}: {p.value}</p>
      ))}
    </div>
  );
};

export default function Usage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('consumer');
  const [subs, setSubs] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [usage, setUsage] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  // Owner analytics
  const [myApis, setMyApis] = useState([]);
  const [selectedApiId, setSelectedApiId] = useState('');
  const [ownerUsage, setOwnerUsage] = useState([]);
  const [ownerLoading, setOwnerLoading] = useState(false);

  useEffect(() => {
    getMySubscriptions()
      .then(r => {
        const active = (r.data || []).filter(s => s.status === 'ACTIVE');
        setSubs(active);
        if (active.length > 0) setSelectedKey(active[0].apiKey);
      })
      .catch(() => {});
    searchApis({ size: 50 })
      .then(r => {
        const apis = (r.data?.content || []).filter(api => api.ownerId === user?.id);
        setMyApis(apis);
        if (apis.length > 0) setSelectedApiId(apis[0].id);
      }).catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!selectedKey) return;
    
    const fetchUsage = async () => {
      setLoading(true);
      try {
        const [u, s] = await Promise.allSettled([
          getUsageByApiKey(selectedKey, { page: 0, size: 50 }),
          getUsageStats(selectedKey),
        ]);
        if (u.status === 'fulfilled') setUsage(u.value.data?.content || []);
        if (s.status === 'fulfilled') setStats(s.value.data);
      } catch (err) {
        console.error('Failed to fetch usage:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchUsage();
    const interval = setInterval(fetchUsage, 15000);
    return () => clearInterval(interval);
  }, [selectedKey]);

  useEffect(() => {
    if (!selectedApiId) return;

    const fetchOwnerUsage = async () => {
      setOwnerLoading(true);
      try {
        const res = await getUsageByApiId(selectedApiId, { page: 0, size: 50 });
        setOwnerUsage(res.data?.content || []);
      } catch (err) {
        console.error('Failed to fetch owner usage:', err);
      } finally {
        setOwnerLoading(false);
      }
    };

    fetchOwnerUsage();
    const interval = setInterval(fetchOwnerUsage, 15000);
    return () => clearInterval(interval);
  }, [selectedApiId]);

  const chartData = (() => {
    const byDate = {};
    usage.forEach(u => {
      let d = 'Unknown';
      if (typeof u.requestTime === 'string') {
        d = u.requestTime.slice(0, 10);
      } else if (Array.isArray(u.requestTime)) {
        const [year, month, day] = u.requestTime;
        d = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
      byDate[d] = (byDate[d] || 0) + 1;
    });
    return Object.entries(byDate).slice(-14).map(([date, count]) => ({ date: date.slice(5), requests: count }));
  })();

  const ownerChartData = (() => {
    const byDate = {};
    ownerUsage.forEach(u => {
      let d = 'Unknown';
      if (typeof u.requestTime === 'string') {
        d = u.requestTime.slice(0, 10);
      } else if (Array.isArray(u.requestTime)) {
        const [year, month, day] = u.requestTime;
        d = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      }
      byDate[d] = (byDate[d] || 0) + 1;
    });
    return Object.entries(byDate).slice(-14).map(([date, count]) => ({ date: date.slice(5), requests: count }));
  })();

  const computeStats = () => {
    if (!stats) return { total: '0', last24h: '0', success: '0%', errors: '0' };
    let successCount = 0;
    let errorCount = 0;
    if (stats.statusCodeBreakdown) {
      Object.entries(stats.statusCodeBreakdown).forEach(([code, count]) => {
        const c = parseInt(code);
        if (c >= 200 && c < 300) successCount += count;
        if (c >= 400) errorCount += count;
      });
    }
    const successRate = stats.totalRequests > 0 ? Math.round((successCount / stats.totalRequests) * 100) : 0;

    return {
      total: stats.totalRequests?.toLocaleString() ?? '0',
      last24h: stats.requestsLast24Hours?.toLocaleString() ?? '0',
      success: stats.totalRequests > 0 ? `${successRate}%` : '0%',
      errors: errorCount.toLocaleString()
    };
  };
  const computedStats = computeStats();

  const computeOwnerStats = () => {
    if (!ownerUsage || ownerUsage.length === 0) return { total: '0', last24h: '0', success: '0%', errors: '0' };
    const total = ownerUsage.length;
    const now = new Date();
    const last24h = ownerUsage.filter(u => {
      let reqTime = new Date();
      if (typeof u.requestTime === 'string') {
        reqTime = new Date(u.requestTime);
      } else if (Array.isArray(u.requestTime)) {
        const [y, m, d, h, mn, s, ms] = u.requestTime;
        reqTime = new Date(y, m - 1, d, h || 0, mn || 0, s || 0, ms ? ms / 1000000 : 0);
      }
      return (now - reqTime) <= 24 * 60 * 60 * 1000;
    }).length;
    let successCount = 0;
    let errorCount = 0;
    ownerUsage.forEach(u => {
      const code = u.statusCode;
      if (code >= 200 && code < 300) successCount++;
      if (code >= 400) errorCount++;
    });
    const successRate = total > 0 ? Math.round((successCount / total) * 100) : 0;
    return {
      total: total.toLocaleString(),
      last24h: last24h.toLocaleString(),
      success: `${successRate}%`,
      errors: errorCount.toLocaleString()
    };
  };
  const ownerComputedStats = computeOwnerStats();

  const formatDateTime = (time) => {
    if (!time) return '—';
    if (typeof time === 'string') return new Date(time).toLocaleString();
    if (Array.isArray(time)) {
      const [y, m, d, h, mn, s] = time;
      return new Date(y, m - 1, d, h || 0, mn || 0, s || 0).toLocaleString();
    }
    return '—';
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {[['consumer', 'My Usage (Consumer)'], ['owner', 'API Analytics (Owner)']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-5 py-3 text-sm font-medium transition-colors border-b-2 ${
              tab === key ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* ---- CONSUMER TAB ---- */}
      {tab === 'consumer' && <>
      {/* API Key Selector */}
      {subs.length > 0 && (
        <div className="flex items-center gap-3">
          <label className="text-gray-500 text-sm whitespace-nowrap">API Key:</label>
          <select value={selectedKey} onChange={e => setSelectedKey(e.target.value)}
            className="flex-1 max-w-sm bg-white border border-gray-200 rounded-xl px-4 py-2 text-gray-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 shadow-sm">
            {subs.map(s => (
              <option key={s.apiKey} value={s.apiKey}>
                {s.apiKey?.slice(0, 35)}... (API-{s.apiId})
              </option>
            ))}
          </select>
        </div>
      )}

      {subs.length === 0 ? (
        <div className="text-center py-24 bg-white border border-gray-200 rounded-2xl shadow-sm">
          <Activity size={44} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500 font-medium">No active subscriptions to show usage for</p>
        </div>
      ) : tab === 'consumer' && (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Activity} label="Total Requests" value={computedStats.total} color="violet" />
            <StatCard icon={TrendingUp} label="Last 24h" value={computedStats.last24h} color="indigo" />
            <StatCard icon={CheckCircle} label="Success Rate" value={computedStats.success} color="emerald" />
            <StatCard icon={XCircle} label="Errors" value={computedStats.errors} color="rose" />
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
              <h3 className="text-gray-900 font-semibold text-sm mb-4">Requests per Day (last 14 days)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
                  <Bar dataKey="requests" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Usage Table */}
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
              <h3 className="text-gray-900 font-semibold text-sm">Recent Requests</h3>
            </div>
            {loading ? (
              <div className="p-5 space-y-2">
                {[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : usage.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-400 text-sm">No usage data yet</p>
                <p className="text-gray-400 text-xs mt-2">Test your API in the Sandbox to generate usage data</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      {['Endpoint', 'Method', 'Status', 'Timestamp'].map(h => (
                        <th key={h} className="text-left text-gray-500 font-medium px-5 py-3 text-xs">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {usage.slice(0, 20).map((u, i) => (
                      <tr key={i} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="px-5 py-3 text-gray-700 font-mono text-xs">{u.endpoint}</td>
                        <td className="px-5 py-3">
                          <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono border border-indigo-100">{u.httpMethod || 'GET'}</span>
                        </td>
                        <td className="px-5 py-3">
                          <Badge label={u.statusCode}
                            color={u.statusCode >= 200 && u.statusCode < 300 ? 'green' : u.statusCode >= 400 ? 'red' : 'yellow'} />
                        </td>
                        <td className="px-5 py-3 text-gray-400 text-xs">{formatDateTime(u.requestTime)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
      </> }

      {/* ---- OWNER ANALYTICS TAB ---- */}
      {tab === 'owner' && (
        <div className="space-y-6">
          {myApis.length === 0 ? (
            <div className="text-center py-24 bg-white border border-gray-200 rounded-2xl shadow-sm">
              <BarChart2 size={44} className="mx-auto mb-3 text-gray-300" />
              <p className="text-gray-500 font-medium">You haven't published any APIs yet</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <label className="text-gray-500 text-sm whitespace-nowrap">Your API:</label>
                <select value={selectedApiId} onChange={e => setSelectedApiId(e.target.value)}
                  className="flex-1 max-w-sm bg-white border border-gray-200 rounded-xl px-4 py-2 text-gray-900 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 shadow-sm">
                  {myApis.map(a => (
                    <option key={a.id} value={a.id}>{a.name} (ID: {a.id})</option>
                  ))}
                </select>
              </div>

              {/* Owner Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={Activity} label="Total Requests" value={ownerComputedStats.total} color="violet" />
                <StatCard icon={TrendingUp} label="Last 24h" value={ownerComputedStats.last24h} color="indigo" />
                <StatCard icon={CheckCircle} label="Success Rate" value={ownerComputedStats.success} color="emerald" />
                <StatCard icon={XCircle} label="Errors" value={ownerComputedStats.errors} color="rose" />
              </div>

              {ownerChartData.length > 0 && (
                <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                  <h3 className="text-gray-900 font-semibold text-sm mb-4">Incoming Requests per Day (last 14 days)</h3>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={ownerChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(16,185,129,0.06)' }} />
                      <Bar dataKey="requests" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="px-5 py-4 border-b border-gray-100 bg-gray-50">
                  <h3 className="text-gray-900 font-semibold text-sm">All Requests to This API</h3>
                </div>
                {ownerLoading ? (
                  <div className="p-5 space-y-2">
                    {[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />)}
                  </div>
                ) : ownerUsage.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-gray-400 text-sm">No requests logged yet for this API</p>
                    <p className="text-gray-400 text-xs mt-2">Usage is recorded when developers test your API in the Sandbox</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100">
                          {['Consumer', 'API Key', 'Endpoint', 'Method', 'Status', 'Latency', 'Timestamp'].map(h => (
                            <th key={h} className="text-left text-gray-500 font-medium px-5 py-3 text-xs">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {ownerUsage.slice(0, 30).map((u, i) => (
                          <tr key={i} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                            <td className="px-5 py-3">
                              {u.consumerName ? (
                                <div>
                                  <p className="text-gray-800 text-xs font-medium">{u.consumerName}</p>
                                  <p className="text-gray-400 text-[10px]">{u.consumerEmail}</p>
                                </div>
                              ) : (
                                <span className="text-gray-400 text-xs">User #{u.consumerId}</span>
                              )}
                            </td>
                            <td className="px-5 py-3 text-gray-400 font-mono text-xs">{u.apiKey?.slice(0, 16)}...</td>
                            <td className="px-5 py-3 text-gray-700 font-mono text-xs">{u.endpoint}</td>
                            <td className="px-5 py-3">
                              <span className="text-xs px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono border border-indigo-100">{u.httpMethod || 'GET'}</span>
                            </td>
                            <td className="px-5 py-3">
                              <Badge label={u.statusCode}
                                color={u.statusCode >= 200 && u.statusCode < 300 ? 'green' : u.statusCode >= 400 ? 'red' : 'yellow'} />
                            </td>
                            <td className="px-5 py-3 text-gray-400 text-xs">{u.responseTimeMs ? `${u.responseTimeMs}ms` : '—'}</td>
                            <td className="px-5 py-3 text-gray-400 text-xs">{formatDateTime(u.requestTime)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
