import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMySubscriptions, cancelSubscription, regenerateApiKey } from '../services/api';
import Badge from '../components/common/Badge';
import RenewModal from '../components/common/RenewModal';
import { CreditCard, Key, Copy, Check, XCircle, AlertTriangle, RefreshCw, RefreshCcw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Subscriptions() {
  const [subs, setSubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(null);
  const [regenerating, setRegenerating] = useState(null);
  const [copied, setCopied] = useState(null);
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [selectedSub, setSelectedSub] = useState(null);
  const navigate = useNavigate();

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await getMySubscriptions();
      setSubs(res.data || []);
    } catch { toast.error('Failed to load subscriptions'); }
    finally { if (!silent) setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleCancel = async (id) => {
    if (!confirm('Cancel this subscription? For paid plans, you will retain access until the end of your billing cycle.')) return;
    setCancelling(id);
    try {
      await cancelSubscription(id);
      toast.success('Subscription cancelled');
      load(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    } finally { setCancelling(null); }
  };

  const handleRegenerateKey = async (id) => {
    if (!confirm('Are you sure you want to regenerate this API key? The old key will immediately stop working.')) return;
    setRegenerating(id);
    try {
      await regenerateApiKey(id);
      toast.success('API Key regenerated successfully');
      load(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to regenerate API key');
    } finally { setRegenerating(null); }
  };

  const handleRenewClick = (sub) => {
    setSelectedSub(sub);
    setRenewModalOpen(true);
  };

  const handleRenewSuccess = () => {
    load(true);
  };

  const copyKey = (key) => {
    navigator.clipboard.writeText(key).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const statusColor = (s) => ({
    ACTIVE: 'green',
    PENDING_PAYMENT: 'yellow',
    CANCELLED: 'red',
    EXPIRED: 'yellow',
    API_DELETED: 'red'
  }[s] || 'slate');

  const statusLabel = (s) => ({
    ACTIVE: 'Active',
    PENDING_PAYMENT: 'Pending Payment',
    CANCELLED: 'Cancelled',
    EXPIRED: 'Expired',
    API_DELETED: 'API Deleted'
  }[s] || s);

  if (loading) return (
    <div className="space-y-3">
      {[1, 2, 3].map(i => <div key={i} className="h-28 bg-white border border-gray-200 rounded-2xl animate-pulse" />)}
    </div>
  );

  if (subs.length === 0) return (
    <div className="text-center py-24 bg-white border border-gray-200 rounded-2xl shadow-sm">
      <CreditCard size={44} className="mx-auto mb-3 text-gray-300" />
      <p className="text-gray-600 font-medium mb-1">No subscriptions yet</p>
      <p className="text-gray-400 text-sm">Browse the API Catalog to subscribe to APIs</p>
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-gray-500 text-sm">{subs.length} subscription{subs.length !== 1 ? 's' : ''}</p>
      {subs.map(s => (
        <div key={s.id} className={`bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow ${
          s.status === 'API_DELETED' ? 'border-rose-200 bg-rose-50/30' :
          s.status === 'PENDING_PAYMENT' ? 'border-amber-200 bg-amber-50/30' : 'border-gray-200'
        }`}>
          {/* PENDING_PAYMENT banner */}
          {s.status === 'PENDING_PAYMENT' && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-amber-100 border border-amber-200 rounded-xl">
              <AlertTriangle size={14} className="text-amber-500 flex-shrink-0" />
              <p className="text-xs text-amber-700">Payment pending. Complete payment to activate your subscription.</p>
            </div>
          )}
          {/* API_DELETED banner */}
          {s.status === 'API_DELETED' && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-rose-100 border border-rose-200 rounded-xl">
              <AlertTriangle size={14} className="text-rose-500 flex-shrink-0" />
              <p className="text-xs text-rose-700">This API has been removed by its owner. Your subscription and API key are no longer valid.</p>
            </div>
          )}
          {/* Quota Exhausted banner */}
          {s.isQuotaExhausted && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-amber-100 border border-amber-200 rounded-xl">
              <AlertTriangle size={14} className="text-amber-500 flex-shrink-0" />
              <p className="text-xs text-amber-700">Request limit exhausted! Click Renew to get more requests.</p>
            </div>
          )}
          {/* Expired banner */}
          {s.isExpired && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 bg-amber-100 border border-amber-200 rounded-xl">
              <AlertTriangle size={14} className="text-amber-500 flex-shrink-0" />
              <p className="text-xs text-amber-700">Subscription expired! Click Renew to continue using this API.</p>
            </div>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
                s.status === 'API_DELETED' ? 'bg-rose-100' : 'bg-indigo-50'
              }`}>
                {s.status === 'API_DELETED' ? (
                  <AlertTriangle size={20} className="text-rose-500" />
                ) : (
                  <CreditCard size={20} className="text-indigo-600" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-gray-900 font-semibold text-sm">{s.apiName || `API-${s.apiId}`}</span>
                  <Badge label={statusLabel(s.status)} color={statusColor(s.status)} />
                  {s.planName && <span className="text-gray-400 text-xs">· {s.planName}</span>}
                  {s.apiStatus === 'DEPRECATED' && <Badge label="API Deprecated" color="red" />}
                </div>
                {s.publisherName && (
                  <p className="text-gray-400 text-xs mt-0.5">by {s.publisherName}</p>
                )}
                <div className="flex items-center gap-1.5 mt-1">
                  <Key size={12} className="text-gray-400" />
                  <code className={`text-xs font-mono ${s.status === 'API_DELETED' || s.status === 'PENDING_PAYMENT' ? 'text-gray-400 line-through' : 'text-gray-500'}`}>
                    {s.status === 'PENDING_PAYMENT' ? 'Awaiting Payment' : s.apiKey ? `${s.apiKey.slice(0, 30)}...` : 'No Key'}
                  </code>
                  {s.status === 'ACTIVE' && (
                    <button onClick={() => copyKey(s.apiKey)}
                      className="text-gray-400 hover:text-indigo-600 transition-colors" title="Copy Key">
                      {copied === s.apiKey ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                    </button>
                  )}
                  {s.status === 'ACTIVE' && (
                    <button onClick={() => handleRegenerateKey(s.id)}
                      disabled={regenerating === s.id}
                      className="text-gray-400 hover:text-amber-500 transition-colors ml-1 disabled:opacity-50" title="Regenerate Key">
                      <RefreshCcw size={12} className={regenerating === s.id ? 'animate-spin text-amber-500' : ''} />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-500 sm:text-right">
              <div>
                <div>Started: {s.startDate || '—'}</div>
                <div>Expires: {s.endDate || 'No expiry'}</div>
                {s.cancelAtPeriodEnd && (
                  <div className="text-amber-600 font-medium mt-1">Cancels at end of period</div>
                )}
                {s.requestLimit != null && (
                  <div className="mt-2">
                    {s.requestLimit === -1 ? (
                      <span className="text-gray-500 font-medium">Unlimited requests</span>
                    ) : (
                      <div className="flex flex-col gap-1 w-32 sm:ml-auto">
                        <div className="flex justify-between text-[10px] font-medium text-gray-500">
                          <span>{s.currentUsage || 0} used</span>
                          <span className={s.remainingQuota === 0 ? 'text-rose-500 font-bold' : ''}>
                            {s.remainingQuota || 0} remaining
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full transition-all ${
                              s.remainingQuota === 0 ? 'bg-rose-500' : 
                              s.remainingQuota && s.remainingQuota < (s.requestLimit * 0.1) ? 'bg-amber-500' : 'bg-indigo-500'
                            }`}
                            style={{ width: `${Math.min(100, ((s.currentUsage || 0) / s.requestLimit) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {s.apiStatus === 'DEPRECATED' ? (
                <div className="text-center">
                  <span className="text-xs text-rose-500 font-medium">API Deprecated — Cannot Renew</span>
                </div>
              ) : s.needsRenewal || s.isQuotaExhausted || s.isExpired ? (
                <button onClick={() => handleRenewClick(s)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-600 rounded-xl text-xs transition-all font-medium">
                  <RefreshCw size={13} />
                  Renew
                </button>
              ) : s.status === 'PENDING_PAYMENT' ? (
                <button onClick={() => handleRenewClick(s)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl text-xs transition-all font-medium">
                  Complete Payment
                </button>
              ) : s.status === 'ACTIVE' && !s.cancelAtPeriodEnd ? (
                <button onClick={() => handleCancel(s.id)} disabled={cancelling === s.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 rounded-xl text-xs transition-all disabled:opacity-40">
                  <XCircle size={13} />
                  {cancelling === s.id ? 'Cancelling...' : 'Cancel'}
                </button>
              ) : s.status === 'API_DELETED' ? (
                <span className="text-xs text-gray-400 italic">Unavailable</span>
              ) : s.status === 'CANCELLED' ? (
                <button onClick={() => handleRenewClick(s)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 rounded-xl text-xs transition-all font-medium">
                  Re-subscribe
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ))}

      <RenewModal
        subscription={selectedSub}
        isOpen={renewModalOpen}
        onClose={() => setRenewModalOpen(false)}
        onSuccess={handleRenewSuccess}
      />
    </div>
  );
}
