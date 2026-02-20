// Pipeline and Sensor Types

export type SensorType = 'pressure' | 'temperature' | 'flow' | 'vibration' | 'leak' | 'corrosion';
export type SensorStatus = 'online' | 'offline' | 'maintenance' | 'error';
export type AlertSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';
export type AgentStatus = 'online' | 'offline' | 'busy' | 'error';

export interface Sensor {
  id: string;
  name: string;
  type: SensorType;
  location: string;
  pipelineSegmentId: string;
  status: SensorStatus;
  value: number;
  unit: string;
  timestamp: Date;
  minThreshold: number;
  maxThreshold: number;
  batteryLevel?: number;
}

export interface PipelineSegment {
  id: string;
  name: string;
  startPoint: { x: number; y: number };
  endPoint: { x: number; y: number };
  status: 'healthy' | 'warning' | 'critical';
  length: number; // in km
  diameter: number; // in inches
  material: string;
  installationDate: Date;
  lastInspection: Date;
  sensors: string[]; // Sensor IDs
  flowRate: number;
  pressure: number;
  temperature: number;
}

export interface Alert {
  id: string;
  title: string;
  description: string;
  severity: AlertSeverity;
  status: AlertStatus;
  timestamp: Date;
  acknowledgedAt?: Date;
  resolvedAt?: Date;
  sensorId?: string;
  pipelineSegmentId?: string;
  agentId?: string;
}

export interface AIAgent {
  id: string;
  name: string;
  type: 'leak' | 'anomaly' | 'predictive' | 'response' | 'digital_twin';
  status: AgentStatus;
  lastUpdate: Date;
  description: string;
  confidence: number;
  processedEvents: number;
  version: string;
}

export interface MetricDataPoint {
  timestamp: Date;
  value: number;
}

export interface PipelineMetrics {
  flowRate: {
    current: number;
    unit: string;
    history: MetricDataPoint[];
    trend: 'up' | 'down' | 'stable';
  };
  pressure: {
    current: number;
    unit: string;
    history: MetricDataPoint[];
    trend: 'up' | 'down' | 'stable';
  };
  temperature: {
    current: number;
    unit: string;
    history: MetricDataPoint[];
    trend: 'up' | 'down' | 'stable';
  };
}

export interface DigitalTwinState {
  healthScore: number;
  predictionHorizon: number; // hours
  lastSimulationRun: Date;
  simulationStatus: 'idle' | 'running' | 'completed' | 'error';
  predictedFailures: PredictedFailure[];
  optimizationSuggestions: OptimizationSuggestion[];
}

export interface PredictedFailure {
  id: string;
  component: string;
  probability: number;
  estimatedTime: Date;
  severity: AlertSeverity;
  recommendedAction: string;
}

export interface OptimizationSuggestion {
  id: string;
  category: string;
  description: string;
  potentialSavings: number;
  confidence: number;
}

export interface DashboardStats {
  totalPipelines: number;
  activeSensors: number;
  totalAlerts: number;
  criticalAlerts: number;
  systemUptime: number;
  dataThroughput: number;
}