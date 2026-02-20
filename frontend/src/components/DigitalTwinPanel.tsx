import { useState } from 'react';
import type { DigitalTwinState, PipelineSegment } from '@/types';
import { cn, formatRelativeTime, getSeverityColor } from '@/lib/utils';
import { 
  Box, 
  Play, 
  RotateCcw,
  Activity,
  TrendingUp,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Cpu,
  Zap,
  ChevronRight,
  Lightbulb,
  Gauge,
  Droplets,
  BarChart3,
  Brain
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Area, AreaChart } from 'recharts';

interface DigitalTwinPanelProps {
  state: DigitalTwinState;
  segments: PipelineSegment[];
  onRunSimulation: () => void;
}

// Health score gauge component
function HealthGauge({ score }: { score: number }) {
  const getColor = (s: number) => {
    if (s >= 90) return '#10b981';
    if (s >= 70) return '#f59e0b';
    return '#ef4444';
  };

  const getLabel = (s: number) => {
    if (s >= 90) return 'Excellent';
    if (s >= 70) return 'Good';
    return 'Needs Attention';
  };

  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  const color = getColor(score);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-40 h-40">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          {/* Background circle */}
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="8"
          />
          {/* Progress circle with gradient */}
          <defs>
            <linearGradient id={`healthGradient-${score}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={color} />
              <stop offset="100%" stopColor={score >= 90 ? '#34d399' : score >= 70 ? '#fbbf24' : '#f87171'} />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke={`url(#healthGradient-${score})`}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold text-white font-mono">{Math.round(score)}</span>
          <span className="text-xs text-gray-500 mt-1">/ 100</span>
        </div>
      </div>
      <span className={cn(
        "mt-4 px-4 py-1.5 rounded-full text-sm font-semibold border",
        score >= 90 && "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
        score >= 70 && score < 90 && "bg-amber-500/10 text-amber-400 border-amber-500/20",
        score < 70 && "bg-red-500/10 text-red-400 border-red-500/20"
      )}>
        {getLabel(score)}
      </span>
    </div>
  );
}

// Segment health data for pie chart
function SegmentHealthChart({ segments }: { segments: PipelineSegment[] }) {
  const data = [
    { name: 'Healthy', value: segments.filter(s => s.status === 'healthy').length, color: '#10b981' },
    { name: 'Warning', value: segments.filter(s => s.status === 'warning').length, color: '#f59e0b' },
    { name: 'Critical', value: segments.filter(s => s.status === 'critical').length, color: '#ef4444' },
  ].filter(d => d.value > 0);

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={70}
            paddingAngle={4}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip 
            contentStyle={{ 
              backgroundColor: 'rgba(15, 20, 25, 0.95)', 
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px'
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DigitalTwinPanel({ state, segments, onRunSimulation }: DigitalTwinPanelProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'predictions' | 'optimization'>('overview');

  const healthyCount = segments.filter(s => s.status === 'healthy').length;
  const warningCount = segments.filter(s => s.status === 'warning').length;
  const criticalCount = segments.filter(s => s.status === 'critical').length;

  // Sample prediction data for chart
  const predictionData = [
    { time: '00:00', flow: 85, pressure: 42, efficiency: 92 },
    { time: '04:00', flow: 78, pressure: 40, efficiency: 90 },
    { time: '08:00', flow: 92, pressure: 45, efficiency: 88 },
    { time: '12:00', flow: 88, pressure: 43, efficiency: 91 },
    { time: '16:00', flow: 95, pressure: 47, efficiency: 87 },
    { time: '20:00', flow: 82, pressure: 41, efficiency: 89 },
    { time: '24:00', flow: 80, pressure: 40, efficiency: 90 },
  ];

  return (
    <div className="space-y-6">
      {/* Main Digital Twin Card */}
      <div className="scada-panel overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/5 bg-gradient-to-r from-industrial-900 to-industrial-900/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg shadow-cyan-500/25">
                <Box className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-white text-xl">Digital Twin</h2>
                <p className="text-sm text-gray-400">Real-time pipeline simulation & AI prediction</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-4 py-2 bg-industrial-950/50 rounded-xl border border-white/5">
                <Brain className="w-4 h-4 text-cyan-400" />
                <span className="text-sm text-gray-300">AI Model v4.2.1</span>
              </div>
              <button
                onClick={onRunSimulation}
                disabled={state.simulationStatus === 'running'}
                className={cn(
                  "flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200",
                  state.simulationStatus === 'running' 
                    ? "bg-white/5 text-gray-400 cursor-not-allowed border border-white/10"
                    : "bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30"
                )}
              >
                {state.simulationStatus === 'running' ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    Run Simulation
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6">
          {/* Top Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            {/* Health Score */}
            <div className="bg-gradient-to-br from-industrial-950/50 to-industrial-900/30 rounded-2xl p-6 border border-white/5">
              <h3 className="text-sm font-semibold text-gray-400 mb-4 text-center">Pipeline Health Score</h3>
              <HealthGauge score={state.healthScore} />
            </div>

            {/* Segment Distribution */}
            <div className="bg-gradient-to-br from-industrial-950/50 to-industrial-900/30 rounded-2xl p-6 border border-white/5">
              <h3 className="text-sm font-semibold text-gray-400 mb-4 text-center">Segment Status</h3>
              <SegmentHealthChart segments={segments} />
              <div className="flex justify-center gap-4 mt-2">
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-gray-400">{healthyCount} Healthy</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-gray-400">{warningCount} Warn</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span className="text-gray-400">{criticalCount} Critical</span>
                </div>
              </div>
            </div>

            {/* Prediction Horizon */}
            <div className="bg-gradient-to-br from-industrial-950/50 to-industrial-900/30 rounded-2xl p-6 border border-white/5">
              <h3 className="text-sm font-semibold text-gray-400 mb-4">Prediction Horizon</h3>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500/20 to-cyan-500/10 flex items-center justify-center border border-blue-500/20">
                  <Clock className="w-7 h-7 text-blue-400" />
                </div>
                <div>
                  <div className="text-4xl font-bold text-white font-mono tracking-tight">
                    {state.predictionHorizon}
                  </div>
                  <div className="text-sm text-gray-400">hours ahead</div>
                </div>
              </div>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Last Run</span>
                  <span className="text-white font-medium">{formatRelativeTime(state.lastSimulationRun)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-400">Status</span>
                  <span className={cn(
                    "capitalize font-medium",
                    state.simulationStatus === 'completed' && "text-emerald-400",
                    state.simulationStatus === 'running' && "text-amber-400",
                    state.simulationStatus === 'error' && "text-red-400",
                    state.simulationStatus === 'idle' && "text-gray-400"
                  )}>
                    {state.simulationStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* AI Insights */}
            <div className="bg-gradient-to-br from-industrial-950/50 to-industrial-900/30 rounded-2xl p-6 border border-white/5">
              <h3 className="text-sm font-semibold text-gray-400 mb-4">AI Insights</h3>
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500/20 to-red-600/10 flex items-center justify-center border border-red-500/20">
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white font-mono">{state.predictedFailures.length}</div>
                    <div className="text-xs text-gray-400">Predicted Failures</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 flex items-center justify-center border border-amber-500/20">
                    <Lightbulb className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white font-mono">{state.optimizationSuggestions.length}</div>
                    <div className="text-xs text-gray-400">Optimizations</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 flex items-center justify-center border border-emerald-500/20">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white font-mono">{healthyCount}</div>
                    <div className="text-xs text-gray-400">Healthy Segments</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-b border-white/5 mb-6">
            <div className="flex gap-1">
              {[
                { key: 'overview', label: 'Overview', icon: Activity },
                { key: 'predictions', label: 'Predictions', icon: AlertTriangle },
                { key: 'optimization', label: 'Optimization', icon: TrendingUp },
              ].map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key as typeof activeTab)}
                    className={cn(
                      "flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all duration-200",
                      activeTab === tab.key
                        ? "border-cyan-400 text-cyan-400"
                        : "border-transparent text-gray-400 hover:text-gray-200"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tab Content */}
          <div className="min-h-[350px]">
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Segment Status */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-400 mb-4 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Segment Status
                  </h4>
                  <div className="space-y-2">
                    {segments.map(segment => (
                      <div 
                        key={segment.id} 
                        className="flex items-center justify-between p-4 bg-industrial-950/30 rounded-xl border border-white/5 hover:border-white/10 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className={cn(
                            "w-3 h-3 rounded-full",
                            segment.status === 'healthy' && "bg-emerald-400 shadow-lg shadow-emerald-500/50",
                            segment.status === 'warning' && "bg-amber-400 shadow-lg shadow-amber-500/50",
                            segment.status === 'critical' && "bg-red-400 shadow-lg shadow-red-500/50 animate-pulse"
                          )} />
                          <span className="text-sm font-medium text-white">{segment.name}</span>
                        </div>
                        <div className="flex items-center gap-6 text-xs">
                          <div className="flex items-center gap-1.5 text-gray-400">
                            <Droplets className="w-3.5 h-3.5" />
                            {segment.flowRate} m³/h
                          </div>
                          <div className="flex items-center gap-1.5 text-gray-400">
                            <Gauge className="w-3.5 h-3.5" />
                            {segment.pressure} bar
                          </div>
                          <span className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-semibold border",
                            segment.status === 'healthy' && "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                            segment.status === 'warning' && "bg-amber-500/10 text-amber-400 border-amber-500/20",
                            segment.status === 'critical' && "bg-red-500/10 text-red-400 border-red-500/20"
                          )}>
                            {segment.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* System Performance */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-400 mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    System Performance
                  </h4>
                  <div className="space-y-5">
                    {[
                      { label: 'Efficiency', value: 92.4, color: 'from-emerald-500 to-emerald-400' },
                      { label: 'Throughput', value: 87.2, color: 'from-blue-500 to-cyan-400' },
                      { label: 'Reliability', value: state.healthScore, color: state.healthScore >= 90 ? 'from-emerald-500 to-emerald-400' : state.healthScore >= 70 ? 'from-amber-500 to-amber-400' : 'from-red-500 to-red-400' },
                      { label: 'Energy Usage', value: 78.5, color: 'from-amber-500 to-orange-400' },
                    ].map((metric) => (
                      <div key={metric.label}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-gray-400">{metric.label}</span>
                          <span className="text-sm text-white font-mono font-semibold">{metric.value.toFixed(1)}%</span>
                        </div>
                        <div className="h-2.5 bg-white/5 rounded-full overflow-hidden">
                          <div 
                            className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-700", metric.color)}
                            style={{ width: `${metric.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Prediction Chart Preview */}
                  <div className="mt-6 p-4 bg-industrial-950/30 rounded-xl border border-white/5">
                    <h5 className="text-xs font-semibold text-gray-400 mb-3">24h Prediction</h5>
                    <div className="h-32">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={predictionData}>
                          <defs>
                            <linearGradient id="predictionGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <Area 
                            type="monotone" 
                            dataKey="efficiency" 
                            stroke="#0ea5e9" 
                            strokeWidth={2}
                            fill="url(#predictionGradient)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'predictions' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-gray-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Predicted Component Failures
                  </h4>
                  <span className="text-xs text-gray-500 bg-white/5 px-3 py-1 rounded-lg">Next 7 days</span>
                </div>
                {state.predictedFailures.length === 0 ? (
                  <div className="text-center py-16 text-gray-500 bg-industrial-950/30 rounded-2xl border border-white/5">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-4 border border-emerald-500/20">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                    </div>
                    <p className="text-gray-300 font-medium">No failures predicted</p>
                    <p className="text-sm text-gray-500 mt-1">All systems forecasted to operate normally</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {state.predictedFailures.map(failure => (
                      <div 
                        key={failure.id}
                        className="p-5 bg-industrial-950/30 rounded-xl border border-white/5 hover:border-white/10 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <div className={cn(
                              "w-12 h-12 rounded-xl flex items-center justify-center border",
                              failure.severity === 'CRITICAL' && "bg-red-500/10 border-red-500/20 text-red-400",
                              failure.severity === 'HIGH' && "bg-orange-500/10 border-orange-500/20 text-orange-400",
                              failure.severity === 'MEDIUM' && "bg-amber-500/10 border-amber-500/20 text-amber-400"
                            )}>
                              <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div>
                              <h5 className="font-semibold text-white text-base">{failure.component}</h5>
                              <p className="text-sm text-gray-400 mt-1">{failure.recommendedAction}</p>
                              <div className="flex items-center gap-4 mt-3">
                                <span className="text-xs text-gray-500 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5" />
                                  Est: {failure.estimatedTime.toLocaleDateString()}
                                </span>
                                <span className={cn(
                                  "text-xs px-2.5 py-1 rounded-lg border font-medium",
                                  getSeverityColor(failure.severity)
                                )}>
                                  {failure.severity}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-3xl font-bold text-white font-mono">
                              {(failure.probability * 100).toFixed(0)}%
                            </div>
                            <div className="text-xs text-gray-400">probability</div>
                          </div>
                        </div>
                        <div className="mt-4 h-2 bg-white/5 rounded-full overflow-hidden">
                          <div 
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              failure.probability > 0.5 ? "bg-gradient-to-r from-red-500 to-red-400" :
                              failure.probability > 0.3 ? "bg-gradient-to-r from-amber-500 to-amber-400" :
                              "bg-gradient-to-r from-emerald-500 to-emerald-400"
                            )}
                            style={{ width: `${failure.probability * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'optimization' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-gray-400 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4" />
                    Optimization Suggestions
                  </h4>
                  <div className="text-xs text-gray-400">
                    Potential savings: <span className="text-emerald-400 font-semibold">${state.optimizationSuggestions.reduce((acc, s) => acc + s.potentialSavings, 0).toLocaleString()}</span>
                  </div>
                </div>
                {state.optimizationSuggestions.map(suggestion => (
                  <div 
                    key={suggestion.id}
                    className="p-5 bg-industrial-950/30 rounded-xl border border-white/5 hover:border-cyan-500/30 transition-all group"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/10 flex items-center justify-center border border-cyan-500/20 group-hover:border-cyan-500/40 transition-colors">
                          <Lightbulb className="w-6 h-6 text-cyan-400" />
                        </div>
                        <div>
                          <div className="flex items-center gap-3">
                            <h5 className="font-semibold text-white text-base">{suggestion.category}</h5>
                            <span className="text-xs text-gray-500 bg-white/5 px-2 py-1 rounded-lg">
                              {(suggestion.confidence * 100).toFixed(0)}% confidence
                            </span>
                          </div>
                          <p className="text-sm text-gray-300 mt-1">{suggestion.description}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-emerald-400 font-mono">
                          ${suggestion.potentialSavings.toLocaleString()}
                        </div>
                        <div className="text-xs text-gray-400">annual savings</div>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-3">
                      <button className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white text-sm font-semibold rounded-xl transition-all shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30">
                        Apply
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button className="px-4 py-2 text-gray-400 hover:text-white text-sm font-medium transition-colors">
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Additional Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="scada-panel p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/10 flex items-center justify-center border border-cyan-500/20">
              <Cpu className="w-5 h-5 text-cyan-400" />
            </div>
            <h3 className="font-semibold text-white">Model Version</h3>
          </div>
          <p className="text-3xl font-bold text-white font-mono">4.2.1</p>
          <p className="text-sm text-gray-400 mt-1">Last updated 3 days ago</p>
        </div>
        <div className="scada-panel p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-500/10 flex items-center justify-center border border-amber-500/20">
              <Zap className="w-5 h-5 text-amber-400" />
            </div>
            <h3 className="font-semibold text-white">Processing Power</h3>
          </div>
          <p className="text-3xl font-bold text-white font-mono">2.4 PFLOPS</p>
          <p className="text-sm text-gray-400 mt-1">GPU cluster active</p>
        </div>
        <div className="scada-panel p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-green-500/10 flex items-center justify-center border border-emerald-500/20">
              <Activity className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="font-semibold text-white">Data Ingestion</h3>
          </div>
          <p className="text-3xl font-bold text-white font-mono">12.5K</p>
          <p className="text-sm text-gray-400 mt-1">data points/sec</p>
        </div>
      </div>
    </div>
  );
}
