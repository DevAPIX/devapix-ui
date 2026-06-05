import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { searchApis, getCategories } from '../services/api';
import { useAuth } from '../context/AuthContext';
import Badge from '../components/common/Badge';
import SandboxModal from '../components/common/SandboxModal';
import SubscribeModal from '../components/common/SubscribeModal';
import { Search, Globe, Zap, FlaskConical, User } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Catalog() {
  const { user } = useAuth();
  const location = useLocation();
  const [apis, setApis] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedApi, setSelectedApi] = useState(null);
  const [sandboxApi, setSandboxApi] = useState(null);

  const loadApis = async () => {
    setLoading(true);
    try {
      const res = await searchApis({ query, category: categoryFilter || undefined, visibility: 'PUBLIC', page, size: 12 });
      const data = res.data;
      const all = data.content || [];
      setApis(user ? all.filter(a => a.ownerId !== user.id) : all);
      setTotalPages(data.totalPages || 0);
    } catch { toast.error('Failed to load APIs'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadApis(); }, [query, categoryFilter, page, location.key]);
  useEffect(() => {
    getCategories().then(r => setCategories(r.data || [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}
            placeholder="Search APIs..."
            className="w-full bg-white border border-gray-200 rounded-xl pl-9 pr-4 py-2.5 text-gray-900 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 text-sm shadow-sm" />
        </div>
        <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(0); }}
          className="bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-gray-700 text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 min-w-[160px] shadow-sm">
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
        </select>
      </div>

      {/* API Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array(6).fill(0).map((_, i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-2xl p-5 animate-pulse shadow-sm">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-3" />
              <div className="h-3 bg-gray-100 rounded w-full mb-2" />
              <div className="h-3 bg-gray-100 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : apis.length === 0 ? (
        <div className="text-center py-20 text-gray-400">
          <Zap size={40} className="mx-auto mb-3 text-gray-300" />
          <p>No APIs found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {apis.map(api => {
            const isOwner = user && api.ownerId === user.id;
            return (
              <div key={api.id} className="bg-white border border-gray-200 hover:border-indigo-300 hover:shadow-lg rounded-2xl p-5 transition-all group flex flex-col shadow-sm">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center flex-shrink-0">
                    <Zap size={18} className="text-indigo-600" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge label={api.visibility} color={api.visibility === 'PUBLIC' ? 'green' : 'yellow'} />
                    {api.status === 'DEPRECATED' && <Badge label="Deprecated" color="red" />}
                    {isOwner && <Badge label="Your API" color="violet" />}
                  </div>
                </div>
                <h3 className="text-gray-900 font-semibold text-sm mb-1 group-hover:text-indigo-600 transition-colors">{api.name}</h3>
                <p className="text-gray-500 text-xs mb-2 line-clamp-2">{api.description}</p>
                {api.publisherName && (
                  <p className="text-gray-400 text-xs mb-3 flex items-center gap-1">
                    <span className="font-medium text-gray-500">By:</span> {api.publisherName}
                  </p>
                )}
                <div className="flex items-center gap-1.5 text-gray-400 text-xs mb-4">
                  <Globe size={12} />
                  <span className="truncate">{api.baseUrl}</span>
                </div>
                <div className="mt-auto space-y-2">
                  <button onClick={() => setSandboxApi(api)}
                    className="w-full flex items-center justify-center gap-2 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-sm font-medium rounded-xl transition-all">
                    <FlaskConical size={14} /> Test in Sandbox
                  </button>
                  {!isOwner && api.status !== 'DEPRECATED' && (
                    <button onClick={() => setSelectedApi(api)}
                      className="w-full py-2 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-sm font-medium rounded-xl transition-all">
                      View Plans & Subscribe
                    </button>
                  )}
                  {api.status === 'DEPRECATED' && (
                    <p className="text-center text-xs text-rose-500 font-medium py-2">This API has been deprecated by the owner</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
            className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-gray-600 text-sm disabled:opacity-40 hover:border-indigo-400 hover:text-indigo-600 transition-all shadow-sm">
            Previous
          </button>
          <span className="text-gray-500 text-sm px-2">Page {page + 1} of {totalPages}</span>
          <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
            className="px-4 py-2 bg-white border border-gray-200 rounded-xl text-gray-600 text-sm disabled:opacity-40 hover:border-indigo-400 hover:text-indigo-600 transition-all shadow-sm">
            Next
          </button>
        </div>
      )}

      {/* Sandbox Modal */}
      <SandboxModal open={!!sandboxApi} onClose={() => setSandboxApi(null)} api={sandboxApi} />

      {/* Subscribe Modal with Razorpay integration */}
      <SubscribeModal
        api={selectedApi}
        isOpen={!!selectedApi}
        onClose={() => setSelectedApi(null)}
        onSuccess={() => { setSelectedApi(null); loadApis(); }}
      />
    </div>
  );
}
