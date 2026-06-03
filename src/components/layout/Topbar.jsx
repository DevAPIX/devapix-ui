import { useState, useEffect, useRef } from 'react';
import { Bell } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getMySubscriptions } from '../../services/api';

export default function Topbar({ title, collapsed }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const initials = user?.name
    ? user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || 'U';

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await getMySubscriptions();
        const subs = res.data || [];
        const deleted = subs.filter(s => s.status === 'API_DELETED');
        setNotifications(deleted);
      } catch {
        // silently ignore
      }
    };
    fetchNotifications();
    // Poll every 30s for new notifications
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const notifCount = notifications.length;

  return (
    <header className={`fixed top-0 right-0 h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-30 transition-all duration-300 shadow-sm ${collapsed ? 'left-16' : 'left-64'}`}>
      <h1 className="text-gray-900 font-semibold text-lg">{title}</h1>
      <div className="flex items-center gap-3">
        {/* Notification Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setOpen(!open)}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors relative"
          >
            <Bell size={18} />
            {notifCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 min-w-[18px] min-h-[18px] bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white animate-pulse">
                {notifCount > 9 ? '9+' : notifCount}
              </span>
            )}
          </button>

          {/* Dropdown */}
          {open && (
            <div className="absolute right-0 top-12 w-80 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/50">
                <h3 className="text-sm font-semibold text-gray-800">Notifications</h3>
              </div>
              <div className="max-h-72 overflow-y-auto">
                {notifCount === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <Bell size={28} className="mx-auto mb-2 text-gray-300" />
                    <p className="text-gray-400 text-sm">No notifications</p>
                  </div>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} className="px-4 py-3 border-b border-gray-50 hover:bg-rose-50/40 transition-colors">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-rose-500">
                            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-sm text-gray-800 font-medium">API Deleted</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            The API <span className="font-semibold text-gray-700">API-{n.apiId}</span> you were subscribed to
                            {n.planName ? ` (${n.planName} plan)` : ''} has been removed by its owner.
                          </p>
                          <p className="text-[10px] text-gray-400 mt-1">Subscription #{n.id}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {notifCount > 0 && (
                <div className="px-4 py-2.5 border-t border-gray-100 bg-gray-50/50">
                  <a href="/subscriptions" className="text-xs text-indigo-600 hover:text-indigo-700 font-medium">
                    View all subscriptions →
                  </a>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-white text-sm font-bold select-none shadow-md shadow-indigo-200">
          {initials}
        </div>
      </div>
    </header>
  );
}
