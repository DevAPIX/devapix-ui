import { useEffect, useState } from 'react';
import { getMyTransactions } from '../services/api';
import Badge from '../components/common/Badge';
import { Receipt, ArrowUpRight, ArrowDownRight, CreditCard, Calendar, Hash } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getMyTransactions();
        setTransactions(res.data || []);
      } catch {
        toast.error('Failed to load transactions');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const statusColor = (s) => ({
    PAID: 'green',
    CREATED: 'yellow',
    FAILED: 'red',
  }[s] || 'slate');

  const statusLabel = (s) => ({
    PAID: 'Paid',
    CREATED: 'Pending',
    FAILED: 'Failed',
  }[s] || s);

  const typeIcon = (type) => {
    if (type === 'SUBSCRIBE') return <ArrowUpRight size={14} className="text-emerald-500" />;
    if (type === 'RENEW') return <ArrowUpRight size={14} className="text-indigo-500" />;
    return <ArrowDownRight size={14} className="text-gray-400" />;
  };

  const typeLabel = (type) => ({
    SUBSCRIBE: 'New Subscription',
    RENEW: 'Renewal',
    UPGRADE: 'Plan Upgrade',
  }[type] || type);

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-20 bg-white border border-gray-200 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="text-center py-24 bg-white border border-gray-200 rounded-2xl shadow-sm">
        <Receipt size={44} className="mx-auto mb-3 text-gray-300" />
        <p className="text-gray-600 font-medium mb-1">No transactions yet</p>
        <p className="text-gray-400 text-sm">Your payment history will appear here when you make purchases</p>
      </div>
    );
  }

  // Summary stats
  const totalSpent = transactions
    .filter(t => t.status === 'PAID')
    .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
  const paidCount = transactions.filter(t => t.status === 'PAID').length;
  const pendingCount = transactions.filter(t => t.status === 'CREATED').length;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
              <CreditCard size={18} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Total Spent</p>
              <p className="text-gray-900 text-xl font-bold">₹{totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Receipt size={18} className="text-indigo-600" />
            </div>
            <div>
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Completed</p>
              <p className="text-gray-900 text-xl font-bold">{paidCount}</p>
            </div>
          </div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
              <Calendar size={18} className="text-amber-600" />
            </div>
            <div>
              <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">Pending</p>
              <p className="text-gray-900 text-xl font-bold">{pendingCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction List */}
      <div>
        <p className="text-gray-500 text-sm mb-3">{transactions.length} transaction{transactions.length !== 1 ? 's' : ''}</p>
        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="hidden sm:grid grid-cols-6 gap-4 px-5 py-3 bg-gray-50 text-xs font-medium text-gray-500 uppercase tracking-wide border-b border-gray-100">
            <span>Type</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Order ID</span>
            <span>Payment ID</span>
            <span>Date</span>
          </div>
          {transactions.map(txn => (
            <div key={txn.id} className="grid grid-cols-1 sm:grid-cols-6 gap-2 sm:gap-4 px-5 py-4 border-b border-gray-50 hover:bg-gray-50/50 transition-colors items-center">
              <div className="flex items-center gap-2">
                {typeIcon(txn.paymentType)}
                <span className="text-gray-900 text-sm font-medium">{typeLabel(txn.paymentType)}</span>
              </div>
              <div>
                <span className="text-gray-900 text-sm font-bold">
                  {txn.currency === 'INR' ? '₹' : txn.currency}{parseFloat(txn.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div>
                <Badge label={statusLabel(txn.status)} color={statusColor(txn.status)} />
              </div>
              <div className="flex items-center gap-1">
                <Hash size={10} className="text-gray-300" />
                <code className="text-xs text-gray-500 font-mono truncate">{txn.razorpayOrderId ? txn.razorpayOrderId.slice(-12) : '—'}</code>
              </div>
              <div>
                <code className="text-xs text-gray-500 font-mono truncate">{txn.razorpayPaymentId ? txn.razorpayPaymentId.slice(-12) : '—'}</code>
              </div>
              <div>
                <span className="text-xs text-gray-500">{formatDate(txn.createdAt)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
