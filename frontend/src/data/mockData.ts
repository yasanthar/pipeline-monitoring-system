import type {
  Sensor,
  PipelineSegment,
  Alert,
  AIAgent,
  PipelineMetrics,
  DigitalTwinState,
  DashboardStats,
} from '@/types';

// Generate mock sensors
export const generateMockSensors = (): Sensor[] => {
  const sensorTypes = [
    { type: 'pressure', unit: 'bar', min: 10, max: 100 },
    { type: 'temperature', unit: '°C', min: 20, max: 150 },
    { type: 'flow', unit: 'm³/h', min: 100, max: 1000 },
    { type: 'vibration', unit: 'mm/s', min: 0, max: 10 },
    { type: 'leak', unit: 'ppm', min: 0, max: 100 },
    { type: 'corrosion', unit: '%', min: 0, max: 100 },
  ] as const;

  const locations = [
    'Pump Station Alpha',
    'Valve Station 1',
    'Compressor Station',
    'Metering Station',
    'Valve Station 2',
    'Terminal Point',
    'Junction A',
    'Junction B',
    'Isolation Valve X1',
    'Flow Control Y3',
  ];

  const sensors: Sensor[] = [];

  for (let i = 0; i < 40; i++) {
    const sensorConfig = sensorTypes[i % sensorTypes.length];
    const location = locations[i % locations.length];
    const segmentId = `segment-${Math.floor(i / 6) + 1}`;

    sensors.push({
      id: `sensor-${i + 1}`,
      name: `${sensorConfig.type.toUpperCase()}-${String(i + 1).padStart(3, '0')}`,
      type: sensorConfig.type,
      location,
      pipelineSegmentId: segmentId,
      status: Math.random() > 0.9 ? 'offline' : Math.random() > 0.95 ? 'maintenance' : 'online',
      value: sensorConfig.min + Math.random() * (sensorConfig.max - sensorConfig.min),
      unit: sensorConfig.unit,
      timestamp: new Date(),
      minThreshold: sensorConfig.min,
      maxThreshold: sensorConfig.max,
      batteryLevel: Math.random() * 100,
    });
  }

  return sensors;
};

// Generate mock pipeline segments
export const generateMockPipelineSegments = (): PipelineSegment[] => {
  const segments: PipelineSegment[] = [
    {
      id: 'segment-1',
      name: 'Main Trunk Line A',
      startPoint: { x: 50, y: 300 },
      endPoint: { x: 350, y: 300 },
      status: 'healthy',
      length: 45.2,
      diameter: 36,
      material: 'Steel API 5L X65',
      installationDate: new Date('2018-03-15'),
      lastInspection: new Date('2023-11-20'),
      sensors: ['sensor-1', 'sensor-2', 'sensor-3', 'sensor-4', 'sensor-5', 'sensor-6'],
      flowRate: 850,
      pressure: 72.5,
      temperature: 42.3,
    },
    {
      id: 'segment-2',
      name: 'Branch Line B-1',
      startPoint: { x: 200, y: 300 },
      endPoint: { x: 200, y: 150 },
      status: 'warning',
      length: 18.5,
      diameter: 24,
      material: 'Steel API 5L X52',
      installationDate: new Date('2019-06-10'),
      lastInspection: new Date('2024-01-15'),
      sensors: ['sensor-7', 'sensor-8', 'sensor-9', 'sensor-10', 'sensor-11', 'sensor-12'],
      flowRate: 425,
      pressure: 58.2,
      temperature: 38.7,
    },
    {
      id: 'segment-3',
      name: 'Distribution C',
      startPoint: { x: 350, y: 300 },
      endPoint: { x: 550, y: 250 },
      status: 'healthy',
      length: 32.8,
      diameter: 30,
      material: 'Steel API 5L X60',
      installationDate: new Date('2017-09-22'),
      lastInspection: new Date('2023-12-05'),
      sensors: ['sensor-13', 'sensor-14', 'sensor-15', 'sensor-16', 'sensor-17', 'sensor-18'],
      flowRate: 680,
      pressure: 65.4,
      temperature: 41.2,
    },
    {
      id: 'segment-4',
      name: 'Feeder Line D',
      startPoint: { x: 350, y: 300 },
      endPoint: { x: 500, y: 400 },
      status: 'critical',
      length: 22.3,
      diameter: 20,
      material: 'Steel API 5L X52',
      installationDate: new Date('2016-12-01'),
      lastInspection: new Date('2024-02-10'),
      sensors: ['sensor-19', 'sensor-20', 'sensor-21', 'sensor-22', 'sensor-23', 'sensor-24'],
      flowRate: 320,
      pressure: 45.8,
      temperature: 52.1,
    },
    {
      id: 'segment-5',
      name: 'Return Line E',
      startPoint: { x: 550, y: 250 },
      endPoint: { x: 650, y: 350 },
      status: 'healthy',
      length: 28.6,
      diameter: 28,
      material: 'Steel API 5L X60',
      installationDate: new Date('2020-04-18'),
      lastInspection: new Date('2024-02-20'),
      sensors: ['sensor-25', 'sensor-26', 'sensor-27', 'sensor-28', 'sensor-29', 'sensor-30'],
      flowRate: 590,
      pressure: 61.3,
      temperature: 39.8,
    },
    {
      id: 'segment-6',
      name: 'Supply Line F',
      startPoint: { x: 50, y: 300 },
      endPoint: { x: 50, y: 100 },
      status: 'warning',
      length: 15.4,
      diameter: 18,
      material: 'Steel API 5L X42',
      installationDate: new Date('2019-11-30'),
      lastInspection: new Date('2024-01-28'),
      sensors: ['sensor-31', 'sensor-32', 'sensor-33', 'sensor-34', 'sensor-35', 'sensor-36'],
      flowRate: 280,
      pressure: 52.6,
      temperature: 35.4,
    },
    {
      id: 'segment-7',
      name: 'Auxiliary G',
      startPoint: { x: 200, y: 150 },
      endPoint: { x: 400, y: 100 },
      status: 'healthy',
      length: 25.7,
      diameter: 16,
      material: 'Steel API 5L X42',
      installationDate: new Date('2021-02-14'),
      lastInspection: new Date('2024-02-15'),
      sensors: ['sensor-37', 'sensor-38', 'sensor-39', 'sensor-40'],
      flowRate: 195,
      pressure: 48.9,
      temperature: 33.2,
    },
  ];

  return segments;
};

// Generate mock alerts
export const generateMockAlerts = (): Alert[] => {
  const alerts: Alert[] = [
    {
      id: 'alert-1',
      title: 'Pressure Drop Detected',
      description: 'Segment D showing abnormal pressure drop of 15% below nominal',
      severity: 'CRITICAL',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 5), // 5 minutes ago
      sensorId: 'sensor-19',
      pipelineSegmentId: 'segment-4',
      agentId: 'agent-leak',
    },
    {
      id: 'alert-2',
      title: 'High Temperature Warning',
      description: 'Temperature sensor T-024 reading 52.1°C, exceeding threshold of 50°C',
      severity: 'HIGH',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 15), // 15 minutes ago
      sensorId: 'sensor-24',
      pipelineSegmentId: 'segment-4',
      agentId: 'agent-anomaly',
    },
    {
      id: 'alert-3',
      title: 'Flow Rate Anomaly',
      description: 'Flow rate in Branch Line B-1 fluctuating beyond normal parameters',
      severity: 'MEDIUM',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
      sensorId: 'sensor-7',
      pipelineSegmentId: 'segment-2',
      agentId: 'agent-anomaly',
    },
    {
      id: 'alert-4',
      title: 'Vibration Spike',
      description: 'Compressor Station showing increased vibration levels',
      severity: 'MEDIUM',
      status: 'acknowledged',
      timestamp: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
      acknowledgedAt: new Date(Date.now() - 1000 * 60 * 45),
      sensorId: 'sensor-10',
      pipelineSegmentId: 'segment-2',
      agentId: 'agent-anomaly',
    },
    {
      id: 'alert-5',
      title: 'Sensor Offline',
      description: 'Pressure sensor P-003 not responding to polling',
      severity: 'LOW',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 120), // 2 hours ago
      sensorId: 'sensor-3',
      pipelineSegmentId: 'segment-1',
    },
    {
      id: 'alert-6',
      title: 'Maintenance Required',
      description: 'Flow meter F-036 approaching calibration due date',
      severity: 'LOW',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 180), // 3 hours ago
      sensorId: 'sensor-36',
      pipelineSegmentId: 'segment-6',
    },
    {
      id: 'alert-7',
      title: 'Corrosion Detected',
      description: 'Pipeline wall thickness reduced by 12% at location Junction A',
      severity: 'HIGH',
      status: 'active',
      timestamp: new Date(Date.now() - 1000 * 60 * 240), // 4 hours ago
      sensorId: 'sensor-15',
      pipelineSegmentId: 'segment-3',
      agentId: 'agent-predictive',
    },
  ];

  return alerts;
};

// Generate mock AI agents
export const generateMockAgents = (): AIAgent[] => {
  return [
    {
      id: 'agent-leak',
      name: 'Leak Detection Agent',
      type: 'leak',
      status: 'busy',
      lastUpdate: new Date(),
      description: 'Monitors pressure differentials and acoustic signatures for leak detection',
      confidence: 94.5,
      processedEvents: 15234,
      version: '2.4.1',
    },
    {
      id: 'agent-anomaly',
      name: 'Anomaly Detection Agent',
      type: 'anomaly',
      status: 'online',
      lastUpdate: new Date(),
      description: 'Identifies unusual patterns in sensor data using ML models',
      confidence: 91.2,
      processedEvents: 28456,
      version: '3.1.0',
    },
    {
      id: 'agent-predictive',
      name: 'Predictive Maintenance Agent',
      type: 'predictive',
      status: 'online',
      lastUpdate: new Date(),
      description: 'Forecasts equipment failures and maintenance needs',
      confidence: 88.7,
      processedEvents: 8932,
      version: '2.8.3',
    },
    {
      id: 'agent-response',
      name: 'Response Coordination Agent',
      type: 'response',
      status: 'online',
      lastUpdate: new Date(),
      description: 'Automates incident response and alert routing',
      confidence: 96.3,
      processedEvents: 4567,
      version: '1.9.2',
    },
    {
      id: 'agent-digital-twin',
      name: 'Digital Twin Agent',
      type: 'digital_twin',
      status: 'busy',
      lastUpdate: new Date(),
      description: 'Maintains real-time pipeline simulation and optimization',
      confidence: 93.1,
      processedEvents: 12345,
      version: '4.0.0',
    },
  ];
};

// Generate mock metrics history
export const generateMockMetricsHistory = (points: number = 24): PipelineMetrics => {
  const now = Date.now();
  const hourMs = 60 * 60 * 1000;

  const flowHistory = Array.from({ length: points }, (_, i) => ({
    timestamp: new Date(now - (points - i) * hourMs),
    value: 800 + Math.random() * 100 - 50 + Math.sin(i * 0.5) * 30,
  }));

  const pressureHistory = Array.from({ length: points }, (_, i) => ({
    timestamp: new Date(now - (points - i) * hourMs),
    value: 65 + Math.random() * 10 - 5 + Math.cos(i * 0.3) * 3,
  }));

  const tempHistory = Array.from({ length: points }, (_, i) => ({
    timestamp: new Date(now - (points - i) * hourMs),
    value: 40 + Math.random() * 5 - 2.5 + Math.sin(i * 0.2) * 2,
  }));

  return {
    flowRate: {
      current: flowHistory[flowHistory.length - 1].value,
      unit: 'm³/h',
      history: flowHistory,
      trend: 'stable',
    },
    pressure: {
      current: pressureHistory[pressureHistory.length - 1].value,
      unit: 'bar',
      history: pressureHistory,
      trend: 'down',
    },
    temperature: {
      current: tempHistory[tempHistory.length - 1].value,
      unit: '°C',
      history: tempHistory,
      trend: 'up',
    },
  };
};

// Generate mock digital twin state
export const generateMockDigitalTwinState = (): DigitalTwinState => {
  return {
    healthScore: 87,
    predictionHorizon: 72,
    lastSimulationRun: new Date(Date.now() - 1000 * 60 * 30),
    simulationStatus: 'idle',
    predictedFailures: [
      {
        id: 'pred-1',
        component: 'Valve V-12',
        probability: 0.23,
        estimatedTime: new Date(Date.now() + 1000 * 60 * 60 * 168), // 7 days
        severity: 'MEDIUM',
        recommendedAction: 'Schedule inspection within 5 days',
      },
      {
        id: 'pred-2',
        component: 'Pump P-03',
        probability: 0.15,
        estimatedTime: new Date(Date.now() + 1000 * 60 * 60 * 336), // 14 days
        severity: 'LOW',
        recommendedAction: 'Monitor vibration levels closely',
      },
    ],
    optimizationSuggestions: [
      {
        id: 'opt-1',
        category: 'Energy Efficiency',
        description: 'Reduce pump speed by 5% during off-peak hours',
        potentialSavings: 12500,
        confidence: 0.89,
      },
      {
        id: 'opt-2',
        category: 'Flow Optimization',
        description: 'Adjust valve positions for 3% throughput increase',
        potentialSavings: 28000,
        confidence: 0.76,
      },
    ],
  };
};

// Generate dashboard stats
export const generateDashboardStats = (): DashboardStats => {
  return {
    totalPipelines: 7,
    activeSensors: 38,
    totalAlerts: 7,
    criticalAlerts: 2,
    systemUptime: 99.97,
    dataThroughput: 245.8,
  };
};

// Initial data store
export const initialSensors = generateMockSensors();
export const initialSegments = generateMockPipelineSegments();
export const initialAlerts = generateMockAlerts();
export const initialAgents = generateMockAgents();
export const initialMetrics = generateMockMetricsHistory();
export const initialDigitalTwin = generateMockDigitalTwinState();
export const initialStats = generateDashboardStats();
