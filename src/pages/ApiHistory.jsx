import { useEffect, useState } from 'react';
import { searchApis } from '../services/api';
import Badge from '../components/common/Badge';
import { Zap, Globe, History, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

export default function ApiHistory() {
  const { user } = useAuth();
  const [apis, setApis] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadApis = async () => {
    setLoading(true);
    try {
      const res = await searchApis({ size: 100, includeDeleted: true }); // fetch more for history
      const allApis = res.data?.content || [];
      // Backend automatically includes DELETED APIs if ownerId matches (passed automatically via gateway)
      setApis(allApis.filter(api => api.ownerId === user?.id));
    } catch { toast.error('Failed to load API history'); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    loadApis();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-gray-500 text-sm">
          {apis.length} total API{apis.length !== 1 ? 's' : ''} in history
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-20 bg-white border border-gray-200 rounded-2xl animate-pulse shadow-sm" />)}
        </div>
      ) : apis.length === 0 ? (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-2xl shadow-sm">
          <History size={40} className="mx-auto mb-3 text-gray-300" />
          <p className="text-gray-500 font-medium mb-1">No API History</p>
          <p className="text-gray-400 text-sm">You haven't published any APIs yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {apis.map(api => (
            <div key={api.id} className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm flex items-center p-5 gap-4">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                ${api.status === 'DELETED' ? 'bg-red-50' : api.status === 'DEPRECATED' ? 'bg-amber-50' : 'bg-indigo-50'}`}>
                {api.status === 'DELETED' ? (
                  <AlertCircle size={18} className="text-red-500" />
                ) : (
                  <Zap size={18} className={api.status === 'DEPRECATED' ? 'text-amber-500' : 'text-indigo-600'} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-gray-900 font-semibold text-sm">{api.name}</h3>
                  <Badge label={api.visibility} color={api.visibility === 'PUBLIC' ? 'green' : 'yellow'} />
                  {api.status === 'DELETED' && <Badge label="Deleted" color="red" />}
                  {api.status === 'DEPRECATED' && <Badge label="Deprecated" color="amber" />}
                  {(!api.status || api.status === 'ACTIVE' || api.status === 'PUBLISHED') && <Badge label="Active" color="indigo" />}
                </div>
                <p className="text-gray-400 text-xs mt-0.5 flex items-center gap-1">
                  <Globe size={11} /> {api.baseUrl}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-gray-400 block">Created</span>
                <span className="text-sm font-medium text-gray-700">{new Date(api.createdAt || Date.now()).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
