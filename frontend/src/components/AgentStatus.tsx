import { useState } from 'react';
import type { AIAgent } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { 
  Bot, 
  Droplets, 
  Search, 
  Brain, 
  Zap, 
  Box,
  Activity,
  Cpu,
  Clock,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Settings2,
  BarChart3,
  RefreshCw
} from 'lucide-react';

interface AgentStatusProps {
  agents: AIAgent[];
}

const agentIcons: Record<string, React.ReactNode> = {
  leak: <Droplets className="w-5 h-5" />,
  anomaly: <Search className="w-5 h-5" />,
  predictive: <Brain className="w-5 h-5" />,
  response: <Zap className="w-5 h-5" />,
  digital_twin: <Box className="w-5 h-5" />,
};

const agentConfig: Record<string, { name: string; color: string; gradient: string; description: string }> = {
  leak: { 
    name: 'Leak Detection', 
    color: 'text-blue-400', 
    gradient: 'from-blue-500 to-cyan-400',
    description: 'Detects pipeline leaks using acoustic and pressure analysis'
  },
  anomaly: { 
    name: 'Anomaly Detection', 
    color: 'text-purple-400', 
    gradient: 'from-purple-500 to-violet-400',
    description: 'Identifies unusual patterns and deviations'
  },
  predictive: { 
    name: 'Predictive Maintenance', 
    color: 'text-cyan-400', 
    gradient: 'from-cyan-500 to-teal-400',
    description: 'Forecasts equipment failures before they occur'
  },
  response: { 
    name: 'Auto Response', 
    color: 'text-yellow-400', 
    gradient: 'from-yellow-500 to-amber-400',
    description: 'Automates emergency responses and actions'
  },
  digital_twin: { 
    name: 'Digital Twin', 
    color: 'text-pink-400', 
    gradient: 'from-pink-500 to-rose-400',
    description: 'Simulates pipeline behavior for optimization'
  },
};

const statusConfig = {
  online: { color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20', icon: CheckCircle2 },
  busy: { color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', icon: Loader2 },
  offline: { color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/20', icon: AlertCircle },
  error: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', icon: AlertCircle }
};

export function AgentStatus({ agents }: AgentStatusProps) {
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);

  const onlineCount = agents.filter(a => a.status === 'online').length;
  const busyCount = agents.filter(a => a.status === 'busy').length;
  const offlineCount = agents.filter(a => a.status === 'offline' || a.status === 'error').length;
  const totalEvents = agents.reduce((acc, a) => acc + a.processedEvents, 0);

  return (
    <div className="card-industrial overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-surface-800">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center shadow-lg relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent" />
              <Bot className="w-6 h-6 text-white relative z-10" />
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-status-healthy rounded-full border-2 border-surface-900 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">AI Agents</h3>
              <p className="text-xs text-surface-500">{onlineCount} online • {busyCount} busy</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/20 rounded-xl">
            <div className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
            </div>
            <span className="text-sm font-semibold text-green-400">Active</span>
          </div>
        </div>

        {/* Status Summary Cards */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50 text-center group hover:bg-surface-800 transition-colors">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4 text-green-400" />
              </div>
              <span className="text-2xl font-bold text-white">{onlineCount}</span>
            </div>
            <div className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Online</div>
          </div>
          <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50 text-center group hover:bg-surface-800 transition-colors">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                <Loader2 className="w-4 h-4 text-yellow-400 animate-spin" />
              </div>
              <span className="text-2xl font-bold text-white">{busyCount}</span>
            </div>
            <div className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Busy</div>
          </div>
          <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50 text-center group hover:bg-surface-800 transition-colors">
            <div className="flex items-center justify-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-lg bg-gray-500/10 flex items-center justify-center">
                <AlertCircle className="w-4 h-4 text-gray-400" />
              </div>
              <span className="text-2xl font-bold text-white">{offlineCount}</span>
            </div>
            <div className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Offline</div>
          </div>
        </div>
      </div>

      {/* Agent List */}
      <div className="divide-y divide-surface-800 max-h-[400px] overflow-auto scrollbar-thin">
        {agents.map((agent) => {
          const isExpanded = expandedAgent === agent.id;
          const config = agentConfig[agent.type];
          const status = statusConfig[agent.status];
          const StatusIcon = status.icon;
          
          return (
            <div 
              key={agent.id}
              className="p-4 hover:bg-surface-800/30 transition-all duration-200 cursor-pointer group"
              onClick={() => setExpandedAgent(isExpanded ? null : agent.id)}
            >
              <div className="flex items-center gap-4">
                {/* Agent Icon */}
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center border transition-all duration-300",
                  "bg-gradient-to-br",
                  config.gradient,
                  "bg-opacity-10",
                  isExpanded ? "scale-110 shadow-lg" : "group-hover:scale-105"
                )}>
                  <div className="text-white">
                    {agentIcons[agent.type]}
                  </div>
                </div>

                {/* Agent Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-white text-sm">{agent.name}</h4>
                      <p className="text-xs text-surface-500 truncate mt-0.5">{config.description}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={cn(
                        "flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border",
                        status.bg, status.color, status.border
                      )}>
                        <StatusIcon className={cn("w-3.5 h-3.5", agent.status === 'busy' && "animate-spin")} />
                        {agent.status}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-surface-500" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-surface-500" />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Expanded Details */}
              <div className={cn(
                "mt-4 space-y-4 overflow-hidden transition-all duration-300",
                isExpanded ? "max-h-60 opacity-100" : "max-h-0 opacity-0"
              )}>
                {/* Confidence & Events */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-4 h-4 text-accent-primary" />
                      <span className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Confidence</span>
                    </div>
                    <div className="text-2xl font-mono font-bold text-white mb-2">{agent.confidence.toFixed(1)}%</div>
                    <div className="h-2 bg-surface-700 rounded-full overflow-hidden">
                      <div 
                        className={cn("h-full rounded-full bg-gradient-to-r", config.gradient)}
                        style={{ width: `${agent.confidence}%` }}
                      />
                    </div>
                  </div>
                  <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                    <div className="flex items-center gap-2 mb-3">
                      <BarChart3 className="w-4 h-4 text-accent-primary" />
                      <span className="text-xs text-surface-500 uppercase tracking-wider font-semibold">Events</span>
                    </div>
                    <div className="text-2xl font-mono font-bold text-white">{agent.processedEvents.toLocaleString()}</div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-status-healthy">
                      <Activity className="w-3.5 h-3.5" />
                      <span>Processing</span>
                    </div>
                  </div>
                </div>
                
                {/* Last Update & Version */}
                <div className="flex items-center justify-between text-sm bg-surface-800/30 rounded-xl p-4 border border-surface-700/30">
                  <div className="flex items-center gap-2 text-surface-500">
                    <Clock className="w-4 h-4" />
                    <span>Last Update</span>
                  </div>
                  <span className="text-white font-medium">{formatRelativeTime(agent.lastUpdate)}</span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-2">
                  <button className="flex items-center gap-2 px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white text-xs font-semibold rounded-lg transition-all border border-surface-700">
                    <Settings2 className="w-4 h-4" />
                    Configure
                  </button>
                  <button className="flex items-center gap-2 px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white text-xs font-semibold rounded-lg transition-all border border-surface-700">
                    <RefreshCw className="w-4 h-4" />
                    Restart
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-surface-500 px-1 pt-2 border-t border-surface-800">
                  <span>Version</span>
                  <span className="font-mono text-surface-400 bg-surface-800 px-2 py-1 rounded">v{agent.version}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="px-5 py-4 border-t border-surface-800 bg-surface-900/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-surface-800 flex items-center justify-center">
              <Cpu className="w-5 h-5 text-accent-primary" />
            </div>
            <div>
              <div className="text-sm font-semibold text-white">AI Processing Active</div>
              <div className="text-xs text-surface-500">{agents.length} agents running</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-mono font-bold text-white">{totalEvents.toLocaleString()}</div>
            <div className="text-xs text-surface-500 uppercase tracking-wider">Events Processed</div>
          </div>
        </div>
      </div>
    </div>
  );
}
