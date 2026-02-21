import { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  Send, 
  CheckCircle, 
  XCircle, 
  ChevronDown,
  Activity,
  MapPin,
  Thermometer,
  Droplets,
  Gauge,
  Waves
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Sensor {
  id: string;
  name: string;
  type: 'pressure' | 'flow' | 'temperature' | 'acoustic' | 'gas';
  location: string;
  status: 'online' | 'offline' | 'maintenance' | 'error';
  kilometer_marker: number;
}

type Severity = 'critical' | 'high' | 'medium' | 'low';

const severityConfig = {
  critical: { color: 'bg-red-500', text: 'text-red-400', border: 'border-red-500', icon: AlertTriangle },
  high: { color: 'bg-orange-500', text: 'text-orange-400', border: 'border-orange-500', icon: AlertTriangle },
  medium: { color: 'bg-yellow-500', text: 'text-yellow-400', border: 'border-yellow-500', icon: Activity },
  low: { color: 'bg-blue-500', text: 'text-blue-400', border: 'border-blue-500', icon: Activity }
};

const sensorTypeIcons = {
  pressure: Gauge,
  flow: Droplets,
  temperature: Thermometer,
  acoustic: Waves,
  gas: Activity
};

export function OperatorAlertPanel() {
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [selectedSensor, setSelectedSensor] = useState<Sensor | null>(null);
  const [severity, setSeverity] = useState<Severity>('medium');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{success: boolean; message: string; alertId?: string} | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    // Fetch sensors from API
    fetch('/api/sensors')
      .then(r => r.json())
      .then(data => setSensors(data))
      .catch(console.error);
  }, []);

  const handleSubmit = async () => {
    if (!selectedSensor || !title || !description) return;
    
    setLoading(true);
    setResult(null);
    
    try {
      const response = await fetch('/api/alerts/operator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sensor_id: selectedSensor.id,
          severity: severity.toUpperCase(),
          title,
          description,
          location: selectedSensor.location
        })
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setResult({
          success: true,
          message: `Alert created and sent to Telegram!`,
          alertId: data.alert_id
        });
        // Reset form
        setTitle('');
        setDescription('');
        setSeverity('medium');
        setSelectedSensor(null);
      } else {
        setResult({
          success: false,
          message: data.detail || 'Failed to create alert'
        });
      }
    } catch (error) {
      setResult({
        success: false,
        message: 'Network error. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-industrial overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-surface-800 bg-gradient-to-r from-surface-900 to-surface-800">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-status-warning to-orange-600 flex items-center justify-center shadow-lg">
            <AlertTriangle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white text-lg">Operator Alert</h3>
            <p className="text-sm text-surface-500">Create and send alerts to Telegram</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Sensor Selection */}
        <div className="relative">
          <label className="block text-sm font-medium text-surface-400 mb-2">
            Select Sensor
          </label>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className={cn(
              "w-full flex items-center justify-between p-4 rounded-xl border transition-all",
              selectedSensor 
                ? "bg-surface-800 border-accent-primary" 
                : "bg-surface-800/50 border-surface-700 hover:border-surface-600"
            )}
          >
            <div className="flex items-center gap-3">
              {selectedSensor ? (
                <>
                  {(() => {
                    const Icon = sensorTypeIcons[selectedSensor.type] || Activity;
                    return <Icon className="w-5 h-5 text-accent-primary" />;
                  })()}
                  <div className="text-left">
                    <div className="font-semibold text-white">{selectedSensor.name}</div>
                    <div className="text-xs text-surface-500">
                      {selectedSensor.location} • KM {selectedSensor.kilometer_marker}
                    </div>
                  </div>
                </>
              ) : (
                <span className="text-surface-500">Choose a sensor...</span>
              )}
            </div>
            <ChevronDown className={cn("w-5 h-5 text-surface-400 transition-transform", dropdownOpen && "rotate-180")} />
          </button>
          
          {/* Dropdown */}
          {dropdownOpen && (
            <div className="absolute z-20 w-full mt-2 bg-surface-800 border border-surface-700 rounded-xl shadow-2xl max-h-64 overflow-y-auto">
              {sensors.map((sensor) => {
                const Icon = sensorTypeIcons[sensor.type] || Activity;
                return (
                  <button
                    key={sensor.id}
                    onClick={() => {
                      setSelectedSensor(sensor);
                      setDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-3 p-4 hover:bg-surface-700/50 transition-colors border-b border-surface-700/50 last:border-0"
                  >
                    <Icon className="w-5 h-5 text-surface-400" />
                    <div className="text-left flex-1">
                      <div className="font-medium text-white">{sensor.name}</div>
                      <div className="text-xs text-surface-500">
                        {sensor.location} • {sensor.type} • KM {sensor.kilometer_marker}
                      </div>
                    </div>
                    <span className={cn(
                      "w-2 h-2 rounded-full",
                      sensor.status === 'online' ? "bg-status-healthy" : "bg-status-critical"
                    )} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Severity Selection */}
        <div>
          <label className="block text-sm font-medium text-surface-400 mb-3">
            Alert Severity
          </label>
          <div className="grid grid-cols-4 gap-3">
            {(Object.keys(severityConfig) as Severity[]).map((sev) => {
              const config = severityConfig[sev];
              const Icon = config.icon;
              return (
                <button
                  key={sev}
                  onClick={() => setSeverity(sev)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                    severity === sev
                      ? `bg-surface-800 ${config.border} shadow-lg shadow-${sev === 'critical' ? 'red' : sev === 'high' ? 'orange' : sev === 'medium' ? 'yellow' : 'blue'}-500/20`
                      : "bg-surface-800/50 border-surface-700 hover:border-surface-600"
                  )}
                >
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center", config.color)}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <span className={cn("text-xs font-semibold capitalize", severity === sev ? config.text : "text-surface-500")}>
                    {sev}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Title Input */}
        <div>
          <label className="block text-sm font-medium text-surface-400 mb-2">
            Alert Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Pressure Drop Detected"
            className="w-full bg-surface-800 border border-surface-700 rounded-xl px-4 py-3 text-white placeholder-surface-500 focus:outline-none focus:border-accent-primary transition-colors"
          />
        </div>

        {/* Description Input */}
        <div>
          <label className="block text-sm font-medium text-surface-400 mb-2">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue and required action..."
            rows={4}
            className="w-full bg-surface-800 border border-surface-700 rounded-xl px-4 py-3 text-white placeholder-surface-500 focus:outline-none focus:border-accent-primary transition-colors resize-none"
          />
        </div>

        {/* Submit Button */}
        <button
          onClick={handleSubmit}
          disabled={!selectedSensor || !title || !description || loading}
          className={cn(
            "w-full flex items-center justify-center gap-3 p-4 rounded-xl font-semibold text-white transition-all",
            !selectedSensor || !title || !description
              ? "bg-surface-700 cursor-not-allowed"
              : severity === 'critical' 
                ? "bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 shadow-lg shadow-red-500/25"
                : severity === 'high'
                  ? "bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 shadow-lg shadow-orange-500/25"
                  : "bg-gradient-to-r from-accent-primary to-industrial-500 hover:from-industrial-400 hover:to-industrial-300 shadow-lg shadow-accent-primary/25"
          )}
        >
          {loading ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Sending Alert...
            </>
          ) : (
            <>
              <Send className="w-5 h-5" />
              Send Operator Alert
            </>
          )}
        </button>

        {/* Result Message */}
        {result && (
          <div className={cn(
            "p-4 rounded-xl flex items-start gap-3",
            result.success 
              ? "bg-status-healthy/10 border border-status-healthy/30" 
              : "bg-status-critical/10 border border-status-critical/30"
          )}>
            {result.success ? (
              <CheckCircle className="w-5 h-5 text-status-healthy shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-status-critical shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <div className={cn("font-medium", result.success ? "text-status-healthy" : "text-status-critical")}>
                {result.success ? 'Alert Sent!' : 'Error'}
              </div>
              <div className="text-sm text-surface-400 mt-1">{result.message}</div>
              {result.alertId && (
                <div className="text-xs text-surface-500 mt-2 font-mono">
                  Alert ID: {result.alertId}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Info Box */}
        <div className="bg-surface-800/30 rounded-xl p-4 border border-surface-700/50">
          <h4 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-accent-primary" />
            What Happens Next?
          </h4>
          <ol className="text-sm text-surface-400 space-y-1.5 list-decimal list-inside">
            <li>Alert is created in the system</li>
            <li>Notification sent to Telegram bot</li>
            <li>You can Clear or Escalate from Telegram</li>
            <li>Alert appears in dashboard alerts panel</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
