import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

const titles = {
  '/dashboard': 'Dashboard',
  '/catalog': 'API Catalog',
  '/my-apis': 'My APIs',
  '/api-history': 'API History',
  '/subscriptions': 'My Subscriptions',
  '/usage': 'Usage & Analytics',
};

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const title = Object.entries(titles).find(([path]) => location.pathname.startsWith(path))?.[1] || 'DEVAPIX';

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
      <Topbar title={title} collapsed={collapsed} />
      <main className={`pt-16 min-h-screen transition-all duration-300 ${collapsed ? 'pl-16' : 'pl-64'}`}>
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
