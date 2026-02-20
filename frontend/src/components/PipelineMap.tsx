import { useState, useRef } from 'react';
import type { PipelineSegment, Sensor, Alert } from '@/types';
import { cn, formatRelativeTime } from '@/lib/utils';
import { 
  AlertTriangle, 
  MapPin, 
  X, 
  Gauge, 
  Thermometer, 
  Droplets,
  ZoomIn,
  ZoomOut,
  Navigation
} from 'lucide-react';

interface PipelineMapProps {
  segments: PipelineSegment[];
  sensors: Sensor[];
  alerts: Alert[];
  fullWidth?: boolean;
}

export function PipelineMap({ segments, sensors, alerts, fullWidth = false }: PipelineMapProps) {
  const [selectedSegment, setSelectedSegment] = useState<PipelineSegment | null>(null);
  const [hoveredSensor, setHoveredSensor] = useState<Sensor | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const getSegmentAlerts = (segmentId: string) => {
    return alerts.filter(alert => alert.pipelineSegmentId === segmentId && alert.status === 'active');
  };

  const getSegmentSensors = (segmentId: string) => {
    return sensors.filter(sensor => sensor.pipelineSegmentId === segmentId);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return '#00d084';
      case 'warning': return '#ffb800';
      case 'critical': return '#ff4757';
      default: return '#64748b';
    }
  };

  const getStatusGlow = (status: string) => {
    switch (status) {
      case 'healthy': return 'drop-shadow(0 0 8px rgba(0, 208, 132, 0.5))';
      case 'warning': return 'drop-shadow(0 0 8px rgba(255, 184, 0, 0.5))';
      case 'critical': return 'drop-shadow(0 0 8px rgba(255, 71, 87, 0.6))';
      default: return 'none';
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      setMousePos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
    
    if (isDragging) {
      setPan(prev => ({
        x: prev.x + (e.clientX - dragStart.x) * 0.5,
        y: prev.y + (e.clientY - dragStart.y) * 0.5
      }));
      setDragStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleZoomIn = () => setZoom(z => Math.min(z * 1.2, 3));
  const handleZoomOut = () => setZoom(z => Math.max(z / 1.2, 0.5));
  const handleReset = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  const healthyCount = segments.filter(s => s.status === 'healthy').length;
  const warningCount = segments.filter(s => s.status === 'warning').length;
  const criticalCount = segments.filter(s => s.status === 'critical').length;

  return (
    <div className={cn(
      "card-industrial overflow-hidden flex flex-col",
      fullWidth && "h-full"
    )}>
      {/* Header */}
      <div className="panel-header justify-between">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-industrial-500 to-industrial-700 flex items-center justify-center shadow-lg">
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white text-base">Pipeline Network</h3>
            <p className="text-xs text-surface-500">
              {segments.length} segments • {sensors.length} sensors • {alerts.filter(a => a.status === 'active').length} active alerts
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          {/* Status Summary */}
          <div className="hidden sm:flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-status-healthy animate-pulse" />
              <span className="text-xs text-surface-400">{healthyCount} Healthy</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-status-warning" />
              <span className="text-xs text-surface-400">{warningCount} Warning</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-status-critical animate-pulse" />
              <span className="text-xs text-surface-400">{criticalCount} Critical</span>
            </div>
          </div>
          
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 bg-surface-800/50 rounded-lg p-1">
            <button onClick={handleZoomOut} className="p-2 text-surface-400 hover:text-white hover:bg-surface-700 rounded-md transition-all">
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs text-surface-500 w-12 text-center font-mono">{Math.round(zoom * 100)}%</span>
            <button onClick={handleZoomIn} className="p-2 text-surface-400 hover:text-white hover:bg-surface-700 rounded-md transition-all">
              <ZoomIn className="w-4 h-4" />
            </button>
            <button onClick={handleReset} className="p-2 text-surface-400 hover:text-white hover:bg-surface-700 rounded-md transition-all ml-1 border-l border-surface-700">
              <Navigation className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className={cn("flex flex-1 min-h-0", fullWidth ? "h-[calc(100%-80px)]" : "h-[500px]")}>
        {/* SVG Map */}
        <div 
          ref={containerRef}
          className="flex-1 relative bg-surface-950 overflow-hidden cursor-move"
          onMouseMove={handleMouseMove}
          onMouseDown={(e) => { setIsDragging(true); setDragStart({ x: e.clientX, y: e.clientY }); }}
          onMouseUp={() => setIsDragging(false)}
          onMouseLeave={() => setIsDragging(false)}
        >
          {/* Grid Background */}
          <div 
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage: `
                linear-gradient(rgba(51, 65, 85, 0.2) 1px, transparent 1px),
                linear-gradient(90deg, rgba(51, 65, 85, 0.2) 1px, transparent 1px)
              `,
              backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
              transform: `translate(${pan.x}px, ${pan.y}px)`
            }}
          />
          
          <svg
            ref={svgRef}
            viewBox="0 0 800 600"
            className="w-full h-full"
            style={{
              transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
              transformOrigin: 'center',
              transition: isDragging ? 'none' : 'transform 0.2s ease-out'
            }}
          >
            <defs>
              {/* Gradient definitions */}
              <linearGradient id="flowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(0, 212, 255, 0.1)" />
                <stop offset="50%" stopColor="rgba(0, 212, 255, 0.4)" />
                <stop offset="100%" stopColor="rgba(0, 212, 255, 0.1)" />
              </linearGradient>
              
              {/* Glow filters */}
              <filter id="glow-healthy">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
              
              <filter id="glow-warning">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
              
              <filter id="glow-critical">
                <feGaussianBlur stdDeviation="4" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>

              {/* Arrow marker */}
              <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
              </marker>
            </defs>

            {/* Pipeline Segments */}
            {segments.map((segment) => {
              const segmentAlerts = getSegmentAlerts(segment.id);
              const hasCritical = segmentAlerts.some(a => a.severity === 'CRITICAL');
              const isSelected = selectedSegment?.id === segment.id;
              const statusColor = getStatusColor(segment.status);
              const glowFilter = getStatusGlow(segment.status);
              
              // Calculate mid-point for label
              const midX = (segment.startPoint.x + segment.endPoint.x) / 2;
              const midY = (segment.startPoint.y + segment.endPoint.y) / 2;
              
              return (
                <g key={segment.id}>
                  {/* Outer glow ring for selected/critical segments */}
                  {(isSelected || hasCritical) && (
                    <line
                      x1={segment.startPoint.x}
                      y1={segment.startPoint.y}
                      x2={segment.endPoint.x}
                      y2={segment.endPoint.y}
                      stroke={statusColor}
                      strokeWidth={isSelected ? 16 : 14}
                      strokeOpacity={0.2}
                      strokeLinecap="round"
                      className="animate-pulse"
                    />
                  )}
                  
                  {/* Main pipeline line */}
                  <line
                    x1={segment.startPoint.x}
                    y1={segment.startPoint.y}
                    x2={segment.endPoint.x}
                    y2={segment.endPoint.y}
                    stroke={statusColor}
                    strokeWidth={isSelected ? 10 : 7}
                    strokeLinecap="round"
                    className={cn(
                      "cursor-pointer transition-all duration-300",
                      hasCritical && "animate-flash-warning"
                    )}
                    style={{ filter: glowFilter }}
                    onClick={() => setSelectedSegment(segment)}
                  />
                  
                  {/* Inner highlight */}
                  <line
                    x1={segment.startPoint.x}
                    y1={segment.startPoint.y}
                    x2={segment.endPoint.x}
                    y2={segment.endPoint.y}
                    stroke="rgba(255,255,255,0.3)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    className="pointer-events-none"
                  />
                  
                  {/* Flow animation */}
                  <line
                    x1={segment.startPoint.x}
                    y1={segment.startPoint.y}
                    x2={segment.endPoint.x}
                    y2={segment.endPoint.y}
                    stroke="url(#flowGradient)"
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeDasharray="10,20"
                    className="pointer-events-none animate-dash"
                    style={{ opacity: 0.8 }}
                  />
                  
                  {/* Segment label background */}
                  <rect
                    x={midX - 35}
                    y={midY - 12}
                    width={70}
                    height={24}
                    rx={12}
                    fill="#0f172a"
                    stroke={statusColor}
                    strokeWidth={1}
                    opacity={isSelected ? 1 : 0.7}
                  />
                  
                  {/* Segment label */}
                  <text
                    x={midX}
                    y={midY + 4}
                    textAnchor="middle"
                    className="fill-white text-[10px] font-semibold pointer-events-none"
                  >
                    {segment.name}
                  </text>

                  {/* Alert indicator */}
                  {segmentAlerts.length > 0 && (
                    <g>
                      <circle
                        cx={midX}
                        cy={midY}
                        r={isSelected ? 10 : 8}
                        fill={hasCritical ? '#ff4757' : '#ffb800'}
                        className="animate-pulse"
                      />
                      <text
                        x={midX}
                        y={midY + 3}
                        textAnchor="middle"
                        className="fill-white text-[8px] font-bold pointer-events-none"
                      >
                        {segmentAlerts.length}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Junction Points */}
            {segments.map((segment, idx) => (
              <g key={`junction-${idx}`}>
                {/* Start point */}
                <circle
                  cx={segment.startPoint.x}
                  cy={segment.startPoint.y}
                  r={8}
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth={3}
                />
                <circle
                  cx={segment.startPoint.x}
                  cy={segment.startPoint.y}
                  r={4}
                  fill="#64748b"
                />
                
                {/* End point */}
                <circle
                  cx={segment.endPoint.x}
                  cy={segment.endPoint.y}
                  r={8}
                  fill="#1e293b"
                  stroke="#475569"
                  strokeWidth={3}
                />
                <circle
                  cx={segment.endPoint.x}
                  cy={segment.endPoint.y}
                  r={4}
                  fill="#64748b"
                />
              </g>
            ))}

            {/* Sensor Markers */}
            {sensors.map((sensor) => {
              const segment = segments.find(s => s.id === sensor.pipelineSegmentId);
              if (!segment) return null;
              
              const sensorIndex = segment.sensors.indexOf(sensor.id);
              const totalSensors = segment.sensors.length;
              const ratio = totalSensors > 1 ? (sensorIndex + 1) / (totalSensors + 1) : 0.5;
              
              const x = segment.startPoint.x + (segment.endPoint.x - segment.startPoint.x) * ratio;
              const y = segment.startPoint.y + (segment.endPoint.y - segment.startPoint.y) * ratio;
              
              const isOffline = sensor.status === 'offline';
              const isHovered = hoveredSensor?.id === sensor.id;
              
              return (
                <g key={sensor.id}>
                  {/* Sensor glow */}
                  {!isOffline && (
                    <circle
                      cx={x}
                      cy={y}
                      r={isHovered ? 14 : 10}
                      fill={isOffline ? '#64748b' : '#3b82f6'}
                      opacity={0.3}
                      className="animate-pulse"
                    />
                  )}
                  
                  {/* Sensor dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isHovered ? 8 : 6}
                    fill={isOffline ? '#64748b' : '#3b82f6'}
                    stroke="#0f172a"
                    strokeWidth={2}
                    className={cn(
                      "cursor-pointer transition-all duration-200",
                      !isOffline && "animate-pulse-glow"
                    )}
                    onMouseEnter={() => setHoveredSensor(sensor)}
                    onMouseLeave={() => setHoveredSensor(null)}
                  />
                </g>
              );
            })}
          </svg>

          {/* Sensor Tooltip */}
          {hoveredSensor && (
            <div 
              className="absolute bg-surface-900/95 backdrop-blur-sm border border-surface-700 rounded-xl p-4 shadow-2xl pointer-events-none z-20 animate-fade-in"
              style={{ 
                left: Math.min(mousePos.x + 15, (containerRef.current?.clientWidth || 800) - 220), 
                top: Math.max(mousePos.y - 100, 10)
              }}
            >
              <div className="flex items-center gap-2 mb-2">
                <div className={cn(
                  "w-2.5 h-2.5 rounded-full",
                  hoveredSensor.status === 'online' ? "bg-status-healthy animate-pulse" : "bg-surface-500"
                )} />
                <span className="text-xs font-mono text-surface-500 uppercase">{hoveredSensor.id}</span>
              </div>
              <div className="font-semibold text-white mb-1">{hoveredSensor.name}</div>
              <div className="flex items-center gap-3 mt-3">
                <span className={cn(
                  "text-xs px-2.5 py-1 rounded-full font-medium",
                  hoveredSensor.status === 'online' ? 'bg-status-healthy/10 text-status-healthy' : 'bg-surface-700 text-surface-400'
                )}>
                  {hoveredSensor.status}
                </span>
                <span className="text-lg font-mono font-bold text-accent-primary">
                  {hoveredSensor.value.toFixed(1)}
                  <span className="text-sm text-surface-500 ml-1">{hoveredSensor.unit}</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Selected Segment Details Panel */}
        {selectedSegment && (
          <div className="w-80 lg:w-96 border-l border-surface-800 bg-surface-900/50 backdrop-blur-sm overflow-auto scrollbar-thin animate-slide-up">
            <div className="sticky top-0 bg-surface-900/95 backdrop-blur-sm border-b border-surface-800 p-5 z-10">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-white text-lg">{selectedSegment.name}</h4>
                  <p className="text-xs text-surface-500 font-mono mt-0.5">{selectedSegment.id}</p>
                </div>
                <button 
                  onClick={() => setSelectedSegment(null)}
                  className="p-2 text-surface-400 hover:text-white hover:bg-surface-800 rounded-lg transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status Badge */}
              <div className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold mt-4 border",
                selectedSegment.status === 'healthy' && "bg-status-healthy/10 text-status-healthy border-status-healthy/30",
                selectedSegment.status === 'warning' && "bg-status-warning/10 text-status-warning border-status-warning/30",
                selectedSegment.status === 'critical' && "bg-status-critical/10 text-status-critical border-status-critical/30"
              )}>
                <span className={cn(
                  "w-2.5 h-2.5 rounded-full animate-pulse",
                  selectedSegment.status === 'healthy' && "bg-status-healthy shadow-glow-success",
                  selectedSegment.status === 'warning' && "bg-status-warning shadow-glow-warning",
                  selectedSegment.status === 'critical' && "bg-status-critical shadow-glow-danger"
                )} />
                {selectedSegment.status.toUpperCase()}
              </div>
            </div>

            <div className="p-5 space-y-6">
              {/* Specs Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Length</div>
                  <div className="text-xl font-mono font-bold text-white">{selectedSegment.length}<span className="text-sm text-surface-500 ml-1">km</span></div>
                </div>
                <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Diameter</div>
                  <div className="text-xl font-mono font-bold text-white">{selectedSegment.diameter}"</div>
                </div>
                <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Material</div>
                  <div className="text-sm font-bold text-white">{selectedSegment.material}</div>
                </div>
                <div className="bg-surface-800/50 rounded-xl p-4 border border-surface-700/50">
                  <div className="text-xs text-surface-500 uppercase tracking-wider mb-1">Installed</div>
                  <div className="text-sm font-bold text-white">{selectedSegment.installationDate.getFullYear()}</div>
                </div>
              </div>

              {/* Current Readings */}
              <div>
                <h5 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">Current Readings</h5>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 rounded-xl p-4 border border-blue-500/20 text-center">
                    <Droplets className="w-5 h-5 text-blue-400 mx-auto mb-2" />
                    <div className="text-xs text-surface-500 mb-1">Flow</div>
                    <div className="text-lg font-mono font-bold text-white">{selectedSegment.flowRate}</div>
                    <div className="text-xs text-surface-500">m³/h</div>
                  </div>
                  <div className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 rounded-xl p-4 border border-purple-500/20 text-center">
                    <Gauge className="w-5 h-5 text-purple-400 mx-auto mb-2" />
                    <div className="text-xs text-surface-500 mb-1">Pressure</div>
                    <div className="text-lg font-mono font-bold text-white">{selectedSegment.pressure}</div>
                    <div className="text-xs text-surface-500">bar</div>
                  </div>
                  <div className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 rounded-xl p-4 border border-orange-500/20 text-center">
                    <Thermometer className="w-5 h-5 text-orange-400 mx-auto mb-2" />
                    <div className="text-xs text-surface-500 mb-1">Temp</div>
                    <div className="text-lg font-mono font-bold text-white">{selectedSegment.temperature}°</div>
                    <div className="text-xs text-surface-500">C</div>
                  </div>
                </div>
              </div>

              {/* Active Alerts */}
              {getSegmentAlerts(selectedSegment.id).length > 0 && (
                <div>
                  <h5 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">Active Alerts</h5>
                  <div className="space-y-2">
                    {getSegmentAlerts(selectedSegment.id).map(alert => (
                      <div 
                        key={alert.id}
                        className={cn(
                          "p-4 rounded-xl border text-sm animate-in",
                          alert.severity === 'CRITICAL' && "bg-red-500/5 border-red-500/30",
                          alert.severity === 'HIGH' && "bg-orange-500/5 border-orange-500/30",
                          alert.severity === 'MEDIUM' && "bg-yellow-500/5 border-yellow-500/30"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <AlertTriangle className={cn(
                            "w-5 h-5 shrink-0 mt-0.5",
                            alert.severity === 'CRITICAL' && "text-status-critical",
                            alert.severity === 'HIGH' && "text-orange-400",
                            alert.severity === 'MEDIUM' && "text-status-warning"
                          )} />
                          <div className="flex-1">
                            <div className="font-semibold text-white">{alert.title}</div>
                            <div className="text-xs text-surface-500 mt-1">{formatRelativeTime(alert.timestamp)}</div>
                          </div>
                          <span className={cn(
                            "text-[10px] font-bold px-2 py-1 rounded-full uppercase",
                            alert.severity === 'CRITICAL' && "bg-status-critical/20 text-status-critical",
                            alert.severity === 'HIGH' && "bg-orange-500/20 text-orange-400",
                            alert.severity === 'MEDIUM' && "bg-status-warning/20 text-status-warning"
                          )}>
                            {alert.severity}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Sensors */}
              <div>
                <h5 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
                  Sensors ({getSegmentSensors(selectedSegment.id).length})
                </h5>
                <div className="space-y-2">
                  {getSegmentSensors(selectedSegment.id).map(sensor => (
                    <div 
                      key={sensor.id} 
                      className="flex items-center justify-between py-3 px-4 bg-surface-800/50 rounded-xl border border-surface-700/50 hover:border-surface-600 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-2 h-2 rounded-full",
                          sensor.status === 'online' ? "bg-status-healthy animate-pulse" : "bg-surface-500"
                        )} />
                        <span className="text-sm text-surface-200">{sensor.name}</span>
                      </div>
                      <span className={cn(
                        "text-xs font-medium px-2.5 py-1 rounded-full",
                        sensor.status === 'online' ? "bg-status-healthy/10 text-status-healthy" : "bg-surface-700 text-surface-400"
                      )}>
                        {sensor.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
