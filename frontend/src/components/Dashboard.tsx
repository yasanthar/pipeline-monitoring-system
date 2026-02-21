import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { 
  Activity, 
  Bell, 
  Box, 
  BarChart3, 
  Menu, 
  X,
  Zap,
  Shield,
  Server,
  Wifi,
  Cpu,
  GitBranch,
  Settings,
  User,
  Map,
  Bot
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { DashboardStats } from '@/types';
import { cn } from '@/lib/utils';

interface DashboardProps {
  stats: DashboardStats;
}

const navItems = [
  { path: '/', label: 'Overview', icon: Activity },
  { path: '/pipelines', label: 'Pipelines', icon: GitBranch },
  { path: '/map', label: 'Map View', icon: Map },
  { path: '/sensors', label: 'Sensors', icon: Cpu },
  { path: '/alerts', label: 'Alerts', icon: Bell },
  { path: '/digital-twin', label: 'Digital Twin', icon: Box },
  { path: '/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Bot },
];

export function Dashboard({ stats }: DashboardProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-surface-950 flex font-sans">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden animate-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside 
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 w-72",
          "bg-gradient-to-b from-surface-900 to-surface-950",
          "border-r border-surface-800/60",
          "transform transition-all duration-300 ease-out lg:transform-none",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="h-20 flex items-center px-6 border-b border-surface-800/60">
          <div className="flex items-center gap-4">
            <div className="relative w-12 h-12 rounded-xl bg-gradient-to-br from-accent-primary via-industrial-500 to-industrial-600 flex items-center justify-center shadow-glow">
              <GitBranch className="w-6 h-6 text-white" />
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-status-healthy rounded-full border-2 border-surface-900 animate-pulse" />
            </div>
            <div>
              <h1 className="font-bold text-white text-lg tracking-tight">Pipeline<span className="text-accent-primary">OS</span></h1>
              <p className="text-xs text-surface-500 font-medium tracking-wide">SCADA MONITORING</p>
            </div>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)}
            className="ml-auto lg:hidden p-2 text-surface-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          <div className="px-4 py-2">
            <p className="text-xs font-semibold text-surface-500 uppercase tracking-wider">Main Menu</p>
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "group flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                  isActive 
                    ? "bg-gradient-to-r from-accent-primary/10 to-transparent text-accent-primary border-l-2 border-accent-primary" 
                    : "text-surface-400 hover:text-white hover:bg-surface-800/50 border-l-2 border-transparent"
                )}
              >
                <div className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center transition-colors",
                  isActive 
                    ? "bg-accent-primary/10 text-accent-primary" 
                    : "bg-surface-800/50 text-surface-400 group-hover:text-white group-hover:bg-surface-700/50"
                )}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="flex-1">{item.label}</span>
                {item.path === '/alerts' && stats.criticalAlerts > 0 && (
                  <span className="bg-gradient-to-r from-status-critical to-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full animate-pulse shadow-glow-danger">
                    {stats.criticalAlerts}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* System Status Panel */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-surface-800/60 bg-surface-900/50">
          <div className="space-y-4">
            {/* System Status */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-surface-500 uppercase tracking-wider">System Status</span>
              <span className="flex items-center gap-1.5 text-xs font-semibold text-status-healthy">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-status-healthy opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-status-healthy"></span>
                </span>
                ONLINE
              </span>
            </div>
            
            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-800/50 rounded-lg p-3">
                <div className="text-xs text-surface-500 mb-1">Uptime</div>
                <div className="text-lg font-mono font-semibold text-white">{stats.systemUptime.toFixed(1)}%</div>
              </div>
              <div className="bg-surface-800/50 rounded-lg p-3">
                <div className="text-xs text-surface-500 mb-1">Throughput</div>
                <div className="text-lg font-mono font-semibold text-accent-primary">{stats.dataThroughput}</div>
                <div className="text-xs text-surface-500">MB/s</div>
              </div>
            </div>
            
            {/* Progress Bars */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-500">Network</span>
                <span className="text-status-healthy font-mono">98.5%</span>
              </div>
              <div className="h-1.5 bg-surface-800 rounded-full overflow-hidden">
                <div className="h-full w-[98.5%] bg-gradient-to-r from-status-healthy to-emerald-400 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface-950">
        {/* Header */}
        <header className={cn(
          "h-16 lg:h-20 flex items-center justify-between px-4 lg:px-8 sticky top-0 z-30 transition-all duration-300",
          scrolled ? "bg-surface-950/90 backdrop-blur-xl border-b border-surface-800/60 shadow-lg" : "bg-transparent"
        )}>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2.5 -ml-2 text-surface-400 hover:text-white hover:bg-surface-800/50 rounded-lg transition-all"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-xl font-bold text-white hidden sm:block">
                {navItems.find(item => item.path === location.pathname)?.label || 'Dashboard'}
              </h2>
              <p className="text-xs text-surface-500 hidden sm:block">
                Last updated: {new Date().toLocaleTimeString()}
              </p>
            </div>
          </div>

          {/* Right Side Controls */}
          <div className="flex items-center gap-3 sm:gap-5">
            {/* Status Pills */}
            <div className="hidden md:flex items-center gap-4">
              <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-900/80 rounded-lg border border-surface-800">
                <Wifi className="w-4 h-4 text-status-healthy" />
                <span className="text-xs font-medium text-surface-300">Connected</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-900/80 rounded-lg border border-surface-800">
                <Server className="w-4 h-4 text-accent-primary" />
                <span className="text-xs font-medium text-surface-300">Server OK</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-900/80 rounded-lg border border-surface-800">
                <Shield className="w-4 h-4 text-status-healthy" />
                <span className="text-xs font-medium text-surface-300">Secure</span>
              </div>
            </div>

            {/* Live Indicator */}
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-status-healthy/10 to-emerald-500/10 border border-status-healthy/20 rounded-xl">
              <Zap className="w-4 h-4 text-status-healthy animate-pulse" />
              <span className="text-sm font-bold text-status-healthy">LIVE</span>
            </div>

            {/* User Menu */}
            <div className="flex items-center gap-2">
              <button className="p-2 text-surface-400 hover:text-white hover:bg-surface-800/50 rounded-lg transition-all">
                <Settings className="w-5 h-5" />
              </button>
              <button className="w-9 h-9 bg-gradient-to-br from-industrial-500 to-industrial-700 rounded-lg flex items-center justify-center text-white font-semibold text-sm">
                <User className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 lg:p-8 overflow-auto scrollbar-thin">
          <div className="max-w-[1600px] mx-auto animate-slide-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
