import { useState, useMemo } from 'react';
import type { Alert } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { 
  AlertTriangle, 
  Check, 
  Filter, 
  Bell, 
  AlertOctagon,
  AlertCircle,
  Info,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Cpu,
  CheckCircle2
} from 'lucide-react';

interface AlertsPanelProps {
  alerts: Alert[];
  onAcknowledge?: (alertId: string) => void;
  onResolve?: (alertId: string) => void;
  compact?: boolean;
}

type FilterSeverity = 'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
type FilterStatus = 'ALL' | 'active' | 'acknowledged' | 'resolved';

const severityConfig = {
  CRITICAL: { 
    icon: AlertOctagon, 
    color: 'text-red-400', 
    bg: 'bg-red-500/10', 
    border: 'border-red-500/20',
    glow: 'shadow-glow-danger',
    label: 'Critical'
  },
  HIGH: { 
    icon: AlertTriangle, 
    color: 'text-orange-400', 
    bg: 'bg-orange-500/10', 
    border: 'border-orange-500/20',
    glow: '',
    label: 'High'
  },
  MEDIUM: { 
    icon: AlertCircle, 
    color: 'text-yellow-400', 
    bg: 'bg-yellow-500/10', 
    border: 'border-yellow-500/20',
    glow: '',
    label: 'Medium'
  },
  LOW: { 
    icon: Info, 
    color: 'text-slate-400', 
    bg: 'bg-slate-500/10', 
    border: 'border-slate-500/20',
    glow: '',
    label: 'Low'
  }
};

export function AlertsPanel({ alerts, onAcknowledge, onResolve, compact = false }: AlertsPanelProps) {
  const [severityFilter, setSeverityFilter] = useState<FilterSeverity>('ALL');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('ALL');
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      if (severityFilter !== 'ALL' && alert.severity !== severityFilter) return false;
      if (statusFilter !== 'ALL' && alert.status !== statusFilter) return false;
      return true;
    }).sort((a, b) => {
      const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
      if (severityOrder[a.severity] !== severityOrder[b.severity]) {
        return severityOrder[a.severity] - severityOrder[b.severity];
      }
      return b.timestamp.getTime() - a.timestamp.getTime();
    });
  }, [alerts, severityFilter, statusFilter]);

  const alertCounts = useMemo(() => {
    return {
      total: alerts.length,
      critical: alerts.filter(a => a.severity === 'CRITICAL' && a.status === 'active').length,
      high: alerts.filter(a => a.severity === 'HIGH' && a.status === 'active').length,
      medium: alerts.filter(a => a.severity === 'MEDIUM' && a.status === 'active').length,
      low: alerts.filter(a => a.severity === 'LOW' && a.status === 'active').length,
      active: alerts.filter(a => a.status === 'active').length,
      acknowledged: alerts.filter(a => a.status === 'acknowledged').length,
      resolved: alerts.filter(a => a.status === 'resolved').length,
    };
  }, [alerts]);

  const getSeverityConfig = (severity: string) => {
    return severityConfig[severity as keyof typeof severityConfig] || severityConfig.LOW;
  };

  return (
    <div className="card-industrial overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-surface-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg">
              <Bell className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">Active Alerts</h3>
              <p className="text-xs text-surface-500">
                {alertCounts.active} active • {alertCounts.acknowledged} acknowledged • {alertCounts.resolved} resolved
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {alertCounts.critical > 0 && (
              <span className="flex items-center gap-2 bg-gradient-to-r from-red-500 to-rose-600 text-white text-xs font-bold px-4 py-2 rounded-full animate-pulse shadow-glow-danger">
                <AlertOctagon className="w-4 h-4" />
                {alertCounts.critical} Critical
              </span>
            )}
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "p-2.5 rounded-lg transition-all",
                showFilters ? "bg-accent-primary/10 text-accent-primary" : "text-surface-400 hover:text-white hover:bg-surface-800"
              )}
            >
              <Filter className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className={cn(
          "overflow-hidden transition-all duration-300",
          showFilters ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
        )}>
          {/* Status Filter Tabs */}
          {!compact && (
            <div className="flex items-center gap-1 p-1.5 bg-surface-800/50 rounded-xl mb-3">
              {(['ALL', 'active', 'acknowledged', 'resolved'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    "flex-1 px-4 py-2 text-xs font-semibold rounded-lg transition-all",
                    statusFilter === status
                      ? "bg-surface-700 text-white shadow-lg"
                      : "text-surface-400 hover:text-surface-300"
                  )}
                >
                  {status === 'ALL' ? 'All Alerts' : status.charAt(0).toUpperCase() + status.slice(1)}
                  <span className="ml-2 px-2 py-0.5 bg-surface-900 rounded-full text-surface-500">
                    {status === 'ALL' ? alerts.length : 
                     status === 'active' ? alertCounts.active : 
                     status === 'acknowledged' ? alertCounts.acknowledged :
                     alertCounts.resolved}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Severity Filters */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Severity:</span>
            <div className="flex items-center gap-1.5">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => {
                const config = sev === 'ALL' ? null : severityConfig[sev];
                return (
                  <button
                    key={sev}
                    onClick={() => setSeverityFilter(sev)}
                    className={cn(
                      "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all border",
                      severityFilter === sev
                        ? sev === 'ALL' 
                          ? "bg-surface-700 text-white border-surface-600" 
                          : cn(config?.bg, config?.color, config?.border)
                        : "text-surface-500 hover:text-surface-300 border-transparent hover:bg-surface-800/50"
                    )}
                  >
                    {sev === 'ALL' ? 'All' : config?.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Alert List */}
      <div className={cn("overflow-auto scrollbar-thin", compact ? "max-h-[350px]" : "max-h-[600px]")}>
        {filteredAlerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-20 h-20 rounded-2xl bg-surface-800/50 flex items-center justify-center mb-4 border border-surface-700/50">
              <CheckCircle2 className="w-10 h-10 text-status-healthy" />
            </div>
            <p className="text-surface-300 font-medium">No alerts matching your filters</p>
            <p className="text-sm text-surface-500 mt-1">All systems operating normally</p>
          </div>
        ) : (
          <div className="divide-y divide-surface-800">
            {filteredAlerts.map((alert) => {
              const isExpanded = expandedAlert === alert.id;
              const config = getSeverityConfig(alert.severity);
              const Icon = config.icon;
              
              return (
                <div 
                  key={alert.id}
                  className={cn(
                    "p-5 transition-all duration-200",
                    alert.status === 'active' ? "bg-opacity-10" : "opacity-60",
                    alert.severity === 'CRITICAL' && alert.status === 'active' && "bg-red-500/5 hover:bg-red-500/10"
                  )}
                >
                  <div className="flex items-start gap-4">
                    {/* Severity Icon */}
                    <div className={cn(
                      "shrink-0 w-12 h-12 rounded-xl flex items-center justify-center border",
                      config.bg, config.color, config.border,
                      alert.severity === 'CRITICAL' && alert.status === 'active' && config.glow
                    )}>
                      <Icon className="w-6 h-6" />
                    </div>

                    {/* Alert Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-semibold text-white text-sm">{alert.title}</h4>
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="flex items-center gap-1.5 text-xs text-surface-500">
                              <Clock className="w-3.5 h-3.5" />
                              {formatRelativeTime(alert.timestamp)}
                            </span>
                            {alert.sensorId && (
                              <span className="flex items-center gap-1.5 text-xs text-surface-500">
                                <Cpu className="w-3.5 h-3.5" />
                                {alert.sensorId}
                              </span>
                            )}
                            {alert.pipelineSegmentId && (
                              <span className="flex items-center gap-1.5 text-xs text-surface-500">
                                <MapPin className="w-3.5 h-3.5" />
                                {alert.pipelineSegmentId}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className={cn(
                          "shrink-0 text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-wider border",
                          config.bg, config.color, config.border
                        )}>
                          {alert.severity}
                        </span>
                      </div>

                      {/* Description (expandable) */}
                      <div className={cn(
                        "mt-3 text-sm text-surface-400 overflow-hidden transition-all duration-300",
                        isExpanded ? "max-h-32 opacity-100" : "max-h-0 opacity-0"
                      )}>
                        <p className="leading-relaxed">{alert.description}</p>
                        {alert.acknowledgedAt && (
                          <div className="flex items-center gap-2 mt-3 text-xs text-surface-500">
                            <Check className="w-3.5 h-3.5 text-status-healthy" />
                            Acknowledged {formatRelativeTime(alert.acknowledgedAt)}
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 mt-4">
                        {alert.status === 'active' ? (
                          <>
                            <button
                              onClick={() => onAcknowledge?.(alert.id)}
                              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-accent-primary hover:text-white hover:bg-accent-primary/10 rounded-lg transition-all border border-accent-primary/20 hover:border-accent-primary/50"
                            >
                              <Check className="w-4 h-4" />
                              Acknowledge
                            </button>
                            <button
                              onClick={() => onResolve?.(alert.id)}
                              className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-status-healthy hover:text-white hover:bg-status-healthy/10 rounded-lg transition-all border border-status-healthy/20 hover:border-status-healthy/50"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Resolve
                            </button>
                          </>
                        ) : (
                          <span className={cn(
                            "flex items-center gap-2 text-xs font-semibold px-3 py-2 rounded-lg",
                            alert.status === 'acknowledged' ? "text-status-warning bg-status-warning/10" : "text-status-healthy bg-status-healthy/10"
                          )}>
                            {alert.status === 'acknowledged' ? (
                              <><Clock className="w-4 h-4" /> Acknowledged</>
                            ) : (
                              <><CheckCircle2 className="w-4 h-4" /> Resolved</>
                            )}
                          </span>
                        )}
                        <button
                          onClick={() => setExpandedAlert(isExpanded ? null : alert.id)}
                          className="flex items-center gap-1.5 px-3 py-2 text-xs text-surface-500 hover:text-surface-300 ml-auto rounded-lg hover:bg-surface-800/50 transition-all"
                        >
                          {isExpanded ? (
                            <><ChevronUp className="w-4 h-4" /> Less</>
                          ) : (
                            <><ChevronDown className="w-4 h-4" /> More</>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Summary Footer */}
      {!compact && (
        <div className="px-5 py-4 border-t border-surface-800 bg-surface-900/30">
          <div className="grid grid-cols-5 gap-4">
            <div className="text-center p-3 bg-surface-800/30 rounded-xl">
              <div className="text-2xl font-bold text-surface-300">{alertCounts.total}</div>
              <div className="text-xs text-surface-500 uppercase tracking-wider mt-1">Total</div>
            </div>
            <div className="text-center p-3 bg-red-500/5 rounded-xl border border-red-500/10">
              <div className="text-2xl font-bold text-red-400">{alertCounts.critical}</div>
              <div className="text-xs text-red-500/70 uppercase tracking-wider mt-1">Critical</div>
            </div>
            <div className="text-center p-3 bg-orange-500/5 rounded-xl border border-orange-500/10">
              <div className="text-2xl font-bold text-orange-400">{alertCounts.high}</div>
              <div className="text-xs text-orange-500/70 uppercase tracking-wider mt-1">High</div>
            </div>
            <div className="text-center p-3 bg-yellow-500/5 rounded-xl border border-yellow-500/10">
              <div className="text-2xl font-bold text-yellow-400">{alertCounts.medium}</div>
              <div className="text-xs text-yellow-500/70 uppercase tracking-wider mt-1">Medium</div>
            </div>
            <div className="text-center p-3 bg-slate-500/5 rounded-xl border border-slate-500/10">
              <div className="text-2xl font-bold text-slate-400">{alertCounts.low}</div>
              <div className="text-xs text-slate-500/70 uppercase tracking-wider mt-1">Low</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
