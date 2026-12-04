import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  Database,
  Carrot,
  BookOpen,
  CalendarDays,
  History,
  ShoppingCart,
  GitCompare,
  Droplets,
  User,
  Settings,
  ShieldCheck,
  Search,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Leaf,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../components/ui/Button';

const NAV_GROUPS = [
  {
    title: 'Core Tracking',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/ai', label: 'NutriAI', icon: Sparkles },
      { to: '/calculator', label: 'Meal Calculator', icon: Calculator },
      { to: '/foods', label: 'Food Database', icon: Database },
      { to: '/ingredients', label: 'My Ingredients', icon: Carrot },
      { to: '/recipes', label: 'My Recipes', icon: BookOpen },
    ],
  },
  {
    title: 'Planning & Insights',
    items: [
      { to: '/planner', label: 'Meal Planner', icon: CalendarDays },
      { to: '/history', label: 'Nutrition History', icon: History },
      { to: '/shopping-list', label: 'Shopping List', icon: ShoppingCart },
      { to: '/compare', label: 'Food Comparison', icon: GitCompare },
      { to: '/water', label: 'Water Tracker', icon: Droplets },
    ],
  },
  {
    title: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: User },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');

  const handleQuickSearch = (e) => {
    e.preventDefault();
    if (quickSearch.trim()) {
      navigate(`/foods?q=${encodeURIComponent(quickSearch.trim())}`);
      setQuickSearch('');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = () => (
    <div className="space-y-6">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--nt-muted)]/70">
            {group.title}
          </p>
          <div className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-nt-accent/15 text-nt-mint border border-nt-accent/25 shadow-sm'
                        : 'text-[var(--nt-muted)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-text)] border border-transparent'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}

      {user?.role === 'admin' && (
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-amber-400/80">
            Administration
          </p>
          <NavLink
            to="/admin"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'text-[var(--nt-muted)] hover:bg-[var(--nt-elevated)] hover:text-[var(--nt-text)] border border-transparent'
              }`
            }
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Admin Dashboard</span>
          </NavLink>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--nt-bg)] text-[var(--nt-text)] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[var(--nt-border)] bg-[var(--nt-secondary)]">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-[var(--nt-border)]">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-nt-accent text-[#06140E] shadow-glow">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-extrabold tracking-tight">NutriTrack</span>
              <span className="block text-[10px] text-nt-mint font-medium -mt-0.5">Precision Nutrition</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks()}</nav>

        <div className="border-t border-[var(--nt-border)] p-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--nt-elevated)] p-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{user?.name}</p>
              <p className="text-[11px] text-[var(--nt-muted)] truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-[var(--nt-muted)] hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-[var(--nt-secondary)] border-r border-[var(--nt-border)] h-full">
            <div className="flex h-16 items-center justify-between px-5 border-b border-[var(--nt-border)]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-nt-accent text-[#06140E]">
                  <Leaf className="h-4 w-4" />
                </div>
                <span className="text-base font-extrabold">NutriTrack</span>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="p-1 text-[var(--nt-muted)]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-5">{renderNavLinks()}</nav>
            <div className="border-t border-[var(--nt-border)] p-4">
              <Button variant="danger" className="w-full" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Log Out
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--nt-border)] bg-[var(--nt-secondary)]/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3 flex-1">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-xl border border-[var(--nt-border)] p-2 text-[var(--nt-muted)] hover:text-[var(--nt-text)]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleQuickSearch} className="relative hidden sm:block max-w-md w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--nt-muted)]" />
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search foods across DB, USDA, Canada CNF & Open Food Facts..."
                className="w-full rounded-xl border border-[var(--nt-border)] bg-[var(--nt-bg)] pl-10 pr-4 py-2 text-sm text-[var(--nt-text)] placeholder:text-[var(--nt-muted)]/60 outline-none focus:border-nt-accent"
              />
            </form>
          </div>

          <div className="flex items-center gap-2.5">
            <Button size="sm" onClick={() => navigate('/calculator')}>
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Build Meal</span>
            </Button>
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-[var(--nt-border)] bg-[var(--nt-elevated)] p-2 text-[var(--nt-muted)] hover:text-nt-mint transition-colors"
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-nt-accent/20 border border-nt-accent/30 text-sm font-bold text-nt-mint"
              title="Profile"
            >
              {(user?.name || 'U').charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
