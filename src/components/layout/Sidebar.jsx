import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard, BookOpen, PlusCircle, CreditCard,
  Activity, LogOut, Zap, ChevronRight, Tag, Shield, Receipt
} from 'lucide-react';

const OWNER_ROLES = ['OWNER', 'API_PROVIDER', 'PROVIDER', 'ROLE_OWNER', 'ROLE_API_PROVIDER'];

function isOwnerRole(role) {
  if (!role) return false;
  return OWNER_ROLES.some(r => r.toUpperCase() === role.toUpperCase());
}

export default function Sidebar({ collapsed, setCollapsed }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const ownerMode = isOwnerRole(user?.role);

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    ...(!ownerMode ? [
      { to: '/catalog', icon: BookOpen, label: 'API Catalog' },
      { to: '/subscriptions', icon: CreditCard, label: 'Subscriptions' },
      { to: '/transactions', icon: Receipt, label: 'Transactions' },
    ] : [
      { to: '/my-apis', icon: PlusCircle, label: 'My APIs' },
      { to: '/categories', icon: Tag, label: 'Categories' },
      { to: '/catalog', icon: BookOpen, label: 'API Catalog' },
    ]),
    { to: '/usage', icon: Activity, label: 'Usage & Analytics' },
  ];

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <aside className={`fixed top-0 left-0 h-full bg-white border-r border-gray-200 flex flex-col transition-all duration-300 z-40 shadow-sm ${collapsed ? 'w-16' : 'w-64'}`}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-gray-100">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-200">
          <Zap size={16} className="text-white" />
        </div>
        {!collapsed && (
          <span className="text-gray-900 font-bold text-lg tracking-tight">DEVAPIX</span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`ml-auto text-gray-400 hover:text-gray-700 transition-colors ${collapsed ? 'rotate-180' : ''}`}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-0.5 px-2 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 font-semibold'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <Icon size={18} className="flex-shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* User Footer */}
      <div className="border-t border-gray-100 p-3 space-y-1">
        {!collapsed && user && (
          <div className="px-3 py-2 mb-1">
            <p className="text-gray-900 text-sm font-semibold truncate">{user.name || user.email}</p>
            <p className="text-gray-400 text-xs truncate">{user.email}</p>
            {user.role && (
              <span className={`inline-flex items-center gap-1 mt-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                ownerMode ? 'bg-indigo-50 text-indigo-700' : 'bg-emerald-50 text-emerald-700'
              }`}>
                <Shield size={10} />
                {ownerMode ? 'API Provider' : 'Developer'}
              </span>
            )}
          </div>
        )}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-500 hover:bg-red-50 hover:text-red-500 transition-all"
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
