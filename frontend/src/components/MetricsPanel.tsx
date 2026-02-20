import { useMemo } from 'react';
import type { PipelineMetrics } from '@/types';
import { cn } from '@/lib/utils';
import { 
  LineChart, 
  Line,
  ResponsiveContainer, 
  AreaChart, 
  Area,
  YAxis,
  XAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine
} from 'recharts';
import { 
  Droplets, 
  Gauge, 
  Thermometer, 
  TrendingUp,
  TrendingDown,
  Minus,
  Activity,
  AlertTriangle,
  CheckCircle2
} from 'lucide-react';

interface MetricsPanelProps {
  metrics: PipelineMetrics;
  expanded?: boolean;
}

interface MetricCardProps {
  title: string;
  value: number;
  unit: string;
  trend: 'up' | 'down' | 'stable';
  history: { timestamp: Date; value: number }[];
  icon: React.ReactNode;
  color: string;
  gradientFrom: string;
  gradientTo?: string;
  expanded?: boolean;
  status?: 'normal' | 'warning' | 'critical';
}

function MetricCard({ 
  title, 
  value, 
  unit, 
  trend, 
  history, 
  icon, 
  color, 
  gradientFrom,
  expanded,
  status = 'normal'
}: MetricCardProps) {
  const trendIcon = trend === 'up' ? <TrendingUp className="w-4 h-4" /> : 
                    trend === 'down' ? <TrendingDown className="w-4 h-4" /> : 
                    <Minus className="w-4 h-4" />;
  
  const trendColor = trend === 'up' ? 'text-status-healthy' : 
                     trend === 'down' ? 'text-status-critical' : 
                     'text-surface-500';

  const chartData = useMemo(() => {
    return history.map((h, idx) => ({
      value: h.value,
      time: idx,
      label: h.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }));
  }, [history]);

  const minValue = Math.min(...chartData.map(d => d.value));
  const maxValue = Math.max(...chartData.map(d => d.value));
  const avgValue = chartData.reduce((a, b) => a + b.value, 0) / chartData.length;

  // Status color mapping
  const statusConfig = {
    normal: { bg: 'bg-status-healthy/10', border: 'border-status-healthy/20', text: 'text-status-healthy', glow: 'shadow-glow-success' },
    warning: { bg: 'bg-status-warning/10', border: 'border-status-warning/20', text: 'text-status-warning', glow: 'shadow-glow-warning' },
    critical: { bg: 'bg-status-critical/10', border: 'border-status-critical/20', text: 'text-status-critical', glow: 'shadow-glow-danger' }
  };

  const config = statusConfig[status];

  return (
    <div className={cn(
      "card-industrial overflow-hidden group",
      expanded && "col-span-full"
    )}>
      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-4">
            <div className={cn(
              "w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110",
              color
            )}>
              {icon}
            </div>
            <div>
              <h3 className="text-sm font-medium text-surface-500 uppercase tracking-wider">{title}</h3>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-bold text-white font-mono tracking-tight">
                  {value.toFixed(1)}
                </span>
                <span className="text-sm text-surface-500">{unit}</span>
              </div>
            </div>
          </div>
          <div className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-surface-800/50", trendColor)}>
            {trendIcon}
            <span className="text-xs uppercase tracking-wide">{trend}</span>
          </div>
        </div>

        {/* Status Indicator */}
        <div className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg mb-4 border",
          config.bg, config.border
        )}>
          {status === 'normal' ? <CheckCircle2 className={cn("w-4 h-4", config.text)} /> : <AlertTriangle className={cn("w-4 h-4", config.text)} />}
          <span className={cn("text-xs font-medium uppercase tracking-wider", config.text)}>
            {status === 'normal' ? 'Operating Normally' : status === 'warning' ? 'Attention Required' : 'Critical Alert'}
          </span>
        </div>

        {/* Sparkline Chart */}
        <div className={cn("h-20 mb-4", expanded && "h-56")}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id={`gradient-${title}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={gradientFrom} stopOpacity={0.4}/>
                  <stop offset="50%" stopColor={gradientFrom} stopOpacity={0.1}/>
                  <stop offset="95%" stopColor={gradientFrom} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <YAxis domain={[minValue * 0.95, maxValue * 1.05]} hide />
              <Area 
                type="monotone" 
                dataKey="value" 
                stroke={gradientFrom}
                strokeWidth={2.5}
                fill={`url(#gradient-${title})`}
                isAnimationActive={true}
                animationDuration={1500}
              />
              {expanded && (
                <>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                  <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#0f172a', 
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }}
                    itemStyle={{ color: '#fff' }}
                  />
                </>
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Stats Grid */}
        <div className="pt-4 border-t border-surface-800 grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Min</div>
            <div className="text-lg font-mono font-semibold text-white">{minValue.toFixed(1)}</div>
          </div>
          <div className="text-center border-x border-surface-800">
            <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Avg</div>
            <div className="text-lg font-mono font-semibold text-accent-primary">{avgValue.toFixed(1)}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Max</div>
            <div className="text-lg font-mono font-semibold text-white">{maxValue.toFixed(1)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MetricsPanel({ metrics, expanded = false }: MetricsPanelProps) {
  const leakStatus = useMemo(() => {
    const recentPressures = metrics.pressure.history.slice(-5);
    const avgPressure = recentPressures.reduce((a, b) => a + b.value, 0) / recentPressures.length;
    const variance = recentPressures.reduce((a, b) => a + Math.pow(b.value - avgPressure, 2), 0) / recentPressures.length;
    
    if (variance > 5) return { status: 'critical' as const, message: 'Leak Detected', confidence: 92 };
    if (variance > 2) return { status: 'warning' as const, message: 'Anomaly Detected', confidence: 67 };
    return { status: 'normal' as const, message: 'No Leaks', confidence: 98 };
  }, [metrics.pressure.history]);

  // Calculate status for each metric
  const getFlowStatus = (value: number) => {
    if (value > 180 || value < 80) return 'critical';
    if (value > 160 || value < 100) return 'warning';
    return 'normal';
  };

  const getPressureStatus = (value: number) => {
    if (value > 15 || value < 8) return 'critical';
    if (value > 13 || value < 9) return 'warning';
    return 'normal';
  };

  const getTempStatus = (value: number) => {
    if (value > 80 || value < 10) return 'critical';
    if (value > 70 || value < 20) return 'warning';
    return 'normal';
  };

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className={cn(
        "grid gap-5",
        expanded ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-4"
      )}>
        <MetricCard
          title="Flow Rate"
          value={metrics.flowRate.current}
          unit={metrics.flowRate.unit}
          trend={metrics.flowRate.trend}
          history={metrics.flowRate.history}
          icon={<Droplets className="w-6 h-6 text-white" />}
          color="bg-gradient-to-br from-blue-500 to-blue-600"
          gradientFrom="#3b82f6"
          gradientTo="#2563eb"
          expanded={expanded}
          status={getFlowStatus(metrics.flowRate.current)}
        />
        <MetricCard
          title="Pressure"
          value={metrics.pressure.current}
          unit={metrics.pressure.unit}
          trend={metrics.pressure.trend}
          history={metrics.pressure.history}
          icon={<Gauge className="w-6 h-6 text-white" />}
          color="bg-gradient-to-br from-purple-500 to-purple-600"
          gradientFrom="#a855f7"
          gradientTo="#9333ea"
          expanded={expanded}
          status={getPressureStatus(metrics.pressure.current)}
        />
        <MetricCard
          title="Temperature"
          value={metrics.temperature.current}
          unit={metrics.temperature.unit}
          trend={metrics.temperature.trend}
          history={metrics.temperature.history}
          icon={<Thermometer className="w-6 h-6 text-white" />}
          color="bg-gradient-to-br from-orange-500 to-red-500"
          gradientFrom="#f97316"
          gradientTo="#ea580c"
          expanded={expanded}
          status={getTempStatus(metrics.temperature.current)}
        />
        
        {/* Leak Detection Card */}
        <div className="card-industrial overflow-hidden">
          <div className="p-5">
            <div className="flex items-start justify-between mb-5">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center shadow-lg",
                  leakStatus.status === 'normal' ? "bg-gradient-to-br from-green-500 to-emerald-600" :
                  leakStatus.status === 'warning' ? "bg-gradient-to-br from-yellow-500 to-amber-600" : 
                  "bg-gradient-to-br from-red-500 to-rose-600"
                )}>
                  <Activity className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-surface-500 uppercase tracking-wider">Leak Detection</h3>
                  <div className={cn(
                    "text-xl font-bold font-mono mt-1",
                    leakStatus.status === 'normal' ? "text-status-healthy" :
                    leakStatus.status === 'warning' ? "text-status-warning" : "text-status-critical"
                  )}>
                    {leakStatus.message}
                  </div>
                </div>
              </div>
            </div>

            {/* Status Bar */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-surface-400">System Status</span>
                <span className={cn(
                  "text-sm font-bold uppercase tracking-wider",
                  leakStatus.status === 'normal' ? "text-status-healthy" :
                  leakStatus.status === 'warning' ? "text-status-warning" : "text-status-critical"
                )}>
                  {leakStatus.status === 'normal' ? 'Normal' :
                   leakStatus.status === 'warning' ? 'Alert' : 'Critical'}
                </span>
              </div>
              <div className="h-3 bg-surface-800 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full rounded-full transition-all duration-700 relative",
                    leakStatus.status === 'normal' ? "bg-gradient-to-r from-green-500 to-emerald-400 w-full" :
                    leakStatus.status === 'warning' ? "bg-gradient-to-r from-yellow-500 to-amber-400 w-2/3" : 
                    "bg-gradient-to-r from-red-500 to-rose-400 w-1/3 animate-pulse"
                  )}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
                </div>
              </div>
              
              {/* Confidence Score */}
              <div className="flex items-center justify-between">
                <span className="text-xs text-surface-500 uppercase tracking-wider">AI Confidence</span>
                <span className="text-sm font-mono font-semibold text-white">{leakStatus.confidence}%</span>
              </div>
              <div className="h-1.5 bg-surface-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-accent-primary to-industrial-400 rounded-full"
                  style={{ width: `${leakStatus.confidence}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-xs text-surface-500 pt-2">
                <span>Last Scan</span>
                <span className="font-mono text-surface-400">Just now</span>
              </div>
            </div>

            {/* Sensor Grid */}
            <div className="mt-5 pt-5 border-t border-surface-800 grid grid-cols-2 gap-3">
              {[
                { name: 'Acoustic', status: 'Active', color: 'text-status-healthy' },
                { name: 'Pressure', status: 'Active', color: 'text-status-healthy' },
                { name: 'Thermal', status: 'Active', color: 'text-status-healthy' },
                { name: 'Flow', status: leakStatus.status === 'critical' ? 'Alert' : 'Active', color: leakStatus.status === 'critical' ? 'text-status-critical' : 'text-status-healthy' }
              ].map((sensor) => (
                <div key={sensor.name} className="text-center p-3 bg-surface-800/50 rounded-xl border border-surface-700/50">
                  <div className="text-xs text-surface-500 mb-1">{sensor.name}</div>
                  <div className={cn("text-sm font-semibold", sensor.color)}>{sensor.status}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded View Additional Charts */}
      {expanded && (
        <div className="card-industrial p-6">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <Activity className="w-5 h-5 text-accent-primary" />
            Comprehensive Analytics
          </h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics.flowRate.history.map((h, idx) => ({
                time: idx,
                flow: h.value,
                pressure: metrics.pressure.history[idx]?.value || 0,
                temp: metrics.temperature.history[idx]?.value || 0,
                label: h.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }))}>
                <defs>
                  <linearGradient id="colorFlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorPressure" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#a855f7" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorTemp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" orientation="left" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#0f172a', 
                    border: '1px solid #1e293b',
                    borderRadius: '12px',
                    boxShadow: '0 10px 25px rgba(0,0,0,0.5)'
                  }}
                />
                <ReferenceLine yAxisId="left" y={150} stroke="#ef4444" strokeDasharray="3 3" opacity={0.5} />
                <Line 
                  yAxisId="left"
                  type="monotone" 
                  dataKey="flow"
                  name="Flow Rate"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
                <Line 
                  yAxisId="right"
                  type="monotone" 
                  dataKey="pressure"
                  name="Pressure"
                  stroke="#a855f7"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
                <Line 
                  yAxisId="right"
                  type="monotone" 
                  dataKey="temp"
                  name="Temperature"
                  stroke="#f97316"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 6, strokeWidth: 0 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-6 flex items-center justify-center gap-8">
            {[
              { color: '#3b82f6', label: 'Flow Rate', unit: 'm³/h' },
              { color: '#a855f7', label: 'Pressure', unit: 'bar' },
              { color: '#f97316', label: 'Temperature', unit: '°C' }
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-sm text-surface-400">{item.label}</span>
                <span className="text-xs text-surface-600">({item.unit})</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
