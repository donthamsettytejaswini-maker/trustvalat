import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  FileText,
  Users,
  ScrollText,
  Settings,
  Search,
  Lock,
  FileSignature,
  Building2,
  CheckSquare,
  DatabaseBackup,
  LogOut,
  Menu,
  X,
  FolderInput,
  Share2,
  Inbox,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';

function getNavItems(role) {
  if (role === 'SUPER_ADMIN') {
    return [
      { to: '/super-admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/documents', label: 'Documents', icon: FileText },
      { to: '/users', label: 'User Management', icon: Users },
      { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { to: '/settings', label: 'Settings', icon: Settings },
      { to: '/search', label: 'Search', icon: Search },
      { to: '/security', label: 'Security', icon: Lock },
      { to: '/signing', label: 'Signing', icon: FileSignature },
      { to: '/organization', label: 'Organization', icon: Building2 },
      { to: '/approvals', label: 'Approvals', icon: CheckSquare },
      { to: '/backups', label: 'Backups', icon: DatabaseBackup },
    ];
  }
  if (role === 'ADMIN') {
    return [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/documents', label: 'Documents', icon: FileText },
      { to: '/users', label: 'User Management', icon: Users },
      { to: '/audit-logs', label: 'Audit Logs', icon: ScrollText },
      { to: '/approvals', label: 'Approvals', icon: CheckSquare },
      { to: '/search', label: 'Search', icon: Search },
      { to: '/security', label: 'Security', icon: Lock },
      { to: '/settings', label: 'Settings', icon: Settings },
    ];
  }
  return [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/documents', label: 'My Documents', icon: FileText },
    { to: '/documents?tab=shared_with_me', label: 'Shared With Me', icon: FolderInput },
    { to: '/documents?tab=shared_by_me', label: 'Shared By Me', icon: Share2 },
    { to: '/document-requests', label: 'Document Requests', icon: Inbox },
    { to: '/signing', label: 'Signing', icon: FileSignature },
    { to: '/my-activity', label: 'My Activity', icon: Activity },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];
}

export function PortalLayout({ children }) {
  const { user, organization, session, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = getNavItems(user?.role);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const roleLabel =
    user?.role === 'SUPER_ADMIN'
      ? 'Super Admin'
      : user?.role === 'ADMIN'
      ? 'Admin'
      : 'Standard User';

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-navy-950/92 backdrop-blur-xl text-slate-200">
      <div className="px-5 py-4 border-b border-sky-400/15 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-cyan-400/40 flex items-center justify-center">
            <Shield className="w-4 h-4 text-cyan-300" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-tight text-white">ValidShield</div>
            <div className="font-mono text-[10px] text-cyan-300/90 tracking-wider uppercase">
              Zero-Trust Vault
            </div>
          </div>
        </div>
        <button
          className="lg:hidden text-slate-400 hover:text-white"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-sky-400/15 bg-navy-900/50">
        <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400 truncate">
          {organization?.name || 'Enterprise Org'}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-white truncate">{user?.name}</span>
          <Badge tone={user?.role === 'SUPER_ADMIN' ? 'orange' : user?.role === 'ADMIN' ? 'teal' : 'neutral'}>
            {roleLabel}
          </Badge>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto vs-scrollbar py-3 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm font-medium border-l-2 transition-colors ${
                  isActive
                    ? 'border-cyan-400 bg-sky-500/15 text-white'
                    : 'border-transparent text-slate-300 hover:bg-sky-500/10 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0 text-cyan-300/80" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sky-400/15 space-y-3">
        <div className="px-3 py-2.5 rounded-lg bg-navy-900/75 border border-sky-400/15 text-[11px] font-mono space-y-1">
          <div className="flex items-center justify-between text-slate-300">
            <span>MFA</span>
            <span className={user?.mfaEnabled ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {user?.mfaEnabled ? 'ACTIVE' : 'OFF'}
            </span>
          </div>
          {session?.privilegedUntil && new Date(session.privilegedUntil) > new Date() && (
            <div className="flex items-center justify-between text-cyan-300">
              <span>STEP-UP</span>
              <span>VERIFIED</span>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-transparent">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-sky-400/15">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full border-r border-sky-400/20">
            <SidebarContent />
          </div>
          <div className="flex-1 bg-navy-950/70" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-navy-950/80 backdrop-blur-md border-b border-sky-400/15 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-sky-400/25 text-slate-200 hover:bg-sky-500/15"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2.5 text-xs text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="font-medium">Zero-Trust Enforcement</span>
              <span className="text-slate-600">/</span>
              <span className="font-mono text-[11px] text-cyan-200">{user?.email}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => navigate('/search')}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 text-xs text-slate-200 bg-navy-900/75 hover:bg-navy-800 rounded-lg border border-sky-400/20 transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-cyan-300" />
              <span>Search Vault...</span>
            </button>
            <button
              onClick={() => navigate('/settings')}
              className="p-2 rounded-lg border border-sky-400/20 text-slate-200 bg-navy-900/75 hover:bg-navy-800"
              title="Security Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
