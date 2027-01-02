import { Activity, Layers, LogOut } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Layers size={19} strokeWidth={2.2} />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">SplitGateway</span>
        </Link>

        {user && (
          <div className="flex items-center gap-3 sm:gap-6">
            <nav className="flex items-center gap-1 sm:gap-2">
              <NavLink
                to="/"
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                Groups
              </NavLink>
              <NavLink
                to="/gateway"
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Activity size={16} />
                <span className="hidden sm:inline">Gateway Monitor</span>
                <span className="sm:hidden">Monitor</span>
              </NavLink>
            </nav>

            <div className="hidden items-center gap-2 border-l border-slate-200 pl-4 md:flex">
              <span className="max-w-28 truncate text-sm font-medium text-slate-700">{user.name}</span>
              <span className="max-w-40 truncate rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                {user.upi_id || 'Add UPI'}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Navbar;
