import { useState, useMemo } from 'react';
import type { Sensor } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { 
  Search, 
  Activity,
  Battery,
  BatteryLow,
  BatteryMedium,
  BatteryFull,
  BatteryWarning,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Gauge,
  Thermometer,
  Droplets,
  Waves,
  AlertTriangle,
  Filter,
  Download,
  RefreshCw,
  Wifi,
  WifiOff,
  Settings
} from 'lucide-react';

type SortField = 'name' | 'type' | 'location' | 'status' | 'value' | 'timestamp';
type SortDirection = 'asc' | 'desc';

interface SensorTableProps {
  sensors: Sensor[];
}

const typeConfig: Record<string, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  pressure: { 
    icon: <Gauge className="w-4 h-4" />, 
    color: 'text-purple-400', 
    bg: 'bg-purple-500/10',
    label: 'Pressure'
  },
  temperature: { 
    icon: <Thermometer className="w-4 h-4" />, 
    color: 'text-orange-400', 
    bg: 'bg-orange-500/10',
    label: 'Temperature'
  },
  flow: { 
    icon: <Droplets className="w-4 h-4" />, 
    color: 'text-blue-400', 
    bg: 'bg-blue-500/10',
    label: 'Flow'
  },
  vibration: { 
    icon: <Waves className="w-4 h-4" />, 
    color: 'text-cyan-400', 
    bg: 'bg-cyan-500/10',
    label: 'Vibration'
  },
  leak: { 
    icon: <AlertTriangle className="w-4 h-4" />, 
    color: 'text-red-400', 
    bg: 'bg-red-500/10',
    label: 'Leak'
  },
  corrosion: { 
    icon: <Activity className="w-4 h-4" />, 
    color: 'text-yellow-400', 
    bg: 'bg-yellow-500/10',
    label: 'Corrosion'
  },
};

const statusConfig = {
  online: { color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/20', dot: 'bg-green-400', icon: Wifi },
  offline: { color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/20', dot: 'bg-gray-400', icon: WifiOff },
  maintenance: { color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20', dot: 'bg-yellow-400', icon: Settings },
  error: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', dot: 'bg-red-400', icon: AlertTriangle }
};

export function SensorTable({ sensors }: SensorTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const itemsPerPage = 10;

  const filteredSensors = useMemo(() => {
    return sensors.filter(sensor => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!sensor.name.toLowerCase().includes(query) &&
            !sensor.location.toLowerCase().includes(query) &&
            !sensor.id.toLowerCase().includes(query)) {
          return false;
        }
      }
      if (typeFilter !== 'ALL' && sensor.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && sensor.status !== statusFilter) return false;
      return true;
    }).sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'type':
          comparison = a.type.localeCompare(b.type);
          break;
        case 'location':
          comparison = a.location.localeCompare(b.location);
          break;
        case 'status':
          comparison = a.status.localeCompare(b.status);
          break;
        case 'value':
          comparison = a.value - b.value;
          break;
        case 'timestamp':
          comparison = a.timestamp.getTime() - b.timestamp.getTime();
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [sensors, searchQuery, typeFilter, statusFilter, sortField, sortDirection]);

  const totalPages = Math.ceil(filteredSensors.length / itemsPerPage);
  const paginatedSensors = filteredSensors.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getBatteryIcon = (level?: number) => {
    if (level === undefined) return <Battery className="w-4 h-4 text-surface-500" />;
    if (level < 10) return <BatteryWarning className="w-4 h-4 text-red-400 animate-pulse" />;
    if (level < 30) return <BatteryLow className="w-4 h-4 text-red-400" />;
    if (level < 60) return <BatteryMedium className="w-4 h-4 text-yellow-400" />;
    return <BatteryFull className="w-4 h-4 text-green-400" />;
  };

  const sensorTypes = [...new Set(sensors.map(s => s.type))];
  const sensorStatuses = [...new Set(sensors.map(s => s.status))];

  const onlineCount = sensors.filter(s => s.status === 'online').length;
  const offlineCount = sensors.filter(s => s.status === 'offline').length;
  const maintenanceCount = sensors.filter(s => s.status === 'maintenance').length;
  const errorCount = sensors.filter(s => s.status === 'error').length;

  return (
    <div className="card-industrial overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-surface-800">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-500 flex items-center justify-center shadow-lg">
              <Cpu className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white text-lg">Sensor Inventory</h3>
              <p className="text-xs text-surface-500">
                {filteredSensors.length} of {sensors.length} sensors • {onlineCount} online
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2.5 text-surface-400 hover:text-white hover:bg-surface-800 rounded-lg transition-all border border-surface-800">
              <Download className="w-5 h-5" />
            </button>
            <button className="p-2.5 text-surface-400 hover:text-white hover:bg-surface-800 rounded-lg transition-all border border-surface-800">
              <RefreshCw className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all border",
                showFilters 
                  ? "bg-accent-primary/10 text-accent-primary border-accent-primary/30" 
                  : "text-surface-400 hover:text-white hover:bg-surface-800 border-surface-800"
              )}
            >
              <Filter className="w-4 h-4" />
              Filters
            </button>
          </div>
        </div>

        {/* Status Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="flex items-center gap-3 px-4 py-3 bg-green-500/5 rounded-xl border border-green-500/10">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <Wifi className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{onlineCount}</div>
              <div className="text-xs text-surface-500 uppercase tracking-wider">Online</div>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-gray-500/5 rounded-xl border border-gray-500/10">
            <div className="w-10 h-10 rounded-lg bg-gray-500/10 flex items-center justify-center">
              <WifiOff className="w-5 h-5 text-gray-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{offlineCount}</div>
              <div className="text-xs text-surface-500 uppercase tracking-wider">Offline</div>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-yellow-500/5 rounded-xl border border-yellow-500/10">
            <div className="w-10 h-10 rounded-lg bg-yellow-500/10 flex items-center justify-center">
              <Settings className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{maintenanceCount}</div>
              <div className="text-xs text-surface-500 uppercase tracking-wider">Maintenance</div>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 py-3 bg-red-500/5 rounded-xl border border-red-500/10">
            <div className="w-10 h-10 rounded-lg bg-red-500/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{errorCount}</div>
              <div className="text-xs text-surface-500 uppercase tracking-wider">Error</div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className={cn(
          "overflow-hidden transition-all duration-300",
          showFilters ? "max-h-24 opacity-100" : "max-h-0 opacity-0"
        )}>
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-surface-800">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
              <input
                type="text"
                placeholder="Search sensors by name, location, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-surface-800/50 border border-surface-700 rounded-xl text-sm text-white placeholder-surface-500 focus:outline-none focus:border-accent-primary/50 focus:ring-2 focus:ring-accent-primary/20 transition-all"
              />
            </div>

            {/* Type Filter */}
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-4 py-2.5 bg-surface-800/50 border border-surface-700 rounded-xl text-sm text-white focus:outline-none focus:border-accent-primary/50 focus:ring-2 focus:ring-accent-primary/20 transition-all cursor-pointer min-w-[140px]"
            >
              <option value="ALL">All Types</option>
              {sensorTypes.map(type => (
                <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1)}</option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2.5 bg-surface-800/50 border border-surface-700 rounded-xl text-sm text-white focus:outline-none focus:border-accent-primary/50 focus:ring-2 focus:ring-accent-primary/20 transition-all cursor-pointer min-w-[140px]"
            >
              <option value="ALL">All Statuses</option>
              {sensorStatuses.map(status => (
                <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-surface-900/50">
              {[
                { key: 'name', label: 'Sensor' },
                { key: 'type', label: 'Type' },
                { key: 'location', label: 'Location' },
                { key: 'status', label: 'Status' },
                { key: 'value', label: 'Value' },
                { key: 'timestamp', label: 'Last Update' },
              ].map((column) => (
                <th
                  key={column.key}
                  onClick={() => handleSort(column.key as SortField)}
                  className="px-5 py-4 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:text-surface-300 transition-colors whitespace-nowrap select-none"
                >
                  <div className="flex items-center gap-2">
                    {column.label}
                    <ArrowUpDown className={cn(
                      "w-3.5 h-3.5 transition-colors",
                      sortField === column.key ? "text-accent-primary" : "text-surface-600"
                    )} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-800">
            {paginatedSensors.map((sensor) => {
              const sensorTypeConfig = typeConfig[sensor.type] || { icon: <Activity className="w-4 h-4" />, color: 'text-surface-400', bg: 'bg-surface-800', label: sensor.type };
              const statusCfg = statusConfig[sensor.status] || statusConfig.offline;
              const StatusIcon = statusCfg.icon;
              
              // Calculate value percentage for progress bar
              const valueRange = sensor.maxThreshold - sensor.minThreshold;
              const valuePercent = Math.min(100, Math.max(0, ((sensor.value - sensor.minThreshold) / valueRange) * 100));
              const isHigh = sensor.value > sensor.maxThreshold * 0.9;
              const isLow = sensor.value < sensor.minThreshold * 1.1;
              
              return (
                <tr key={sensor.id} className="hover:bg-surface-800/30 transition-colors group">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center border transition-all group-hover:scale-110",
                        sensorTypeConfig.bg, sensorTypeConfig.color, "border-opacity-20 border-current"
                      )}>
                        {sensorTypeConfig.icon}
                      </div>
                      <div>
                        <div className="font-semibold text-white text-sm">{sensor.name}</div>
                        <div className="text-xs text-surface-500 font-mono mt-0.5">{sensor.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border",
                      sensorTypeConfig.bg, sensorTypeConfig.color, "border-opacity-20 border-current"
                    )}>
                      {sensorTypeConfig.icon}
                      <span className="capitalize">{sensorTypeConfig.label}</span>
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="text-sm text-white font-medium">{sensor.location}</div>
                    <div className="text-xs text-surface-500 font-mono mt-0.5">{sensor.pipelineSegmentId}</div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={cn(
                      "inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border",
                      statusCfg.bg, statusCfg.color, statusCfg.border
                    )}>
                      <span className={cn("w-1.5 h-1.5 rounded-full animate-pulse", statusCfg.dot)} />
                      <StatusIcon className="w-3.5 h-3.5" />
                      <span className="capitalize">{sensor.status}</span>
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-lg font-bold text-white">
                        {sensor.value.toFixed(1)}
                      </span>
                      <span className="text-xs text-surface-500">{sensor.unit}</span>
                    </div>
                    {/* Value bar */}
                    <div className="mt-2 w-28 h-1.5 bg-surface-800 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          isHigh ? "bg-red-500" : isLow ? "bg-yellow-500" : "bg-green-500"
                        )}
                        style={{ width: `${valuePercent}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="text-sm text-white">{formatRelativeTime(sensor.timestamp)}</div>
                    {sensor.batteryLevel !== undefined && (
                      <div className="flex items-center gap-2 mt-2 text-xs">
                        {getBatteryIcon(sensor.batteryLevel)}
                        <span className={cn(
                          "font-mono",
                          sensor.batteryLevel < 20 ? "text-red-400" : sensor.batteryLevel < 50 ? "text-yellow-400" : "text-green-400"
                        )}>
                          {Math.round(sensor.batteryLevel)}%
                        </span>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-5 py-4 border-t border-surface-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-sm text-surface-500">
            Showing <span className="text-white font-semibold">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
            <span className="text-white font-semibold">{Math.min(currentPage * itemsPerPage, filteredSensors.length)}</span> of{' '}
            <span className="text-white font-semibold">{filteredSensors.length}</span> sensors
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-800 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-700 transition-all border border-surface-700"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const page = i + 1;
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={cn(
                      "w-10 h-10 rounded-xl text-sm font-semibold transition-all",
                      currentPage === page
                        ? "bg-accent-primary text-surface-950"
                        : "bg-surface-800 text-surface-400 hover:text-white hover:bg-surface-700 border border-surface-700"
                    )}
                  >
                    {page}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface-800 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-700 transition-all border border-surface-700"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
