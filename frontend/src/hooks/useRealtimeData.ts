import { useState, useEffect } from 'react';
import type { Sensor, PipelineSegment, Alert, AIAgent, PipelineMetrics, DigitalTwinState, DashboardStats } from '@/types';
import { initialSensors, initialSegments, initialAlerts, initialAgents, initialMetrics, initialDigitalTwin, initialStats } from '@/data/mockData';

export function useRealtimeData() {
  const [sensors, setSensors] = useState<Sensor[]>(initialSensors);
  const [segments] = useState<PipelineSegment[]>(initialSegments);
  const [alerts, setAlerts] = useState<Alert[]>(initialAlerts);
  const [agents, setAgents] = useState<AIAgent[]>(initialAgents);
  const [metrics, setMetrics] = useState<PipelineMetrics>(initialMetrics);
  const [digitalTwin, setDigitalTwin] = useState<DigitalTwinState>(initialDigitalTwin);
  const [stats, setStats] = useState<DashboardStats>(initialStats);

  useEffect(() => {
    const interval = setInterval(() => {
      // Update sensor values with small random changes
      setSensors(prev => prev.map(sensor => {
        if (sensor.status === 'offline') return sensor;
        
        const variation = (Math.random() - 0.5) * 0.1;
        const newValue = Math.max(
          sensor.minThreshold,
          Math.min(sensor.maxThreshold, sensor.value * (1 + variation))
        );
        
        return {
          ...sensor,
          value: Number(newValue.toFixed(2)),
          timestamp: new Date(),
        };
      }));

      // Update metrics with new values
      setMetrics(prev => {
        const now = new Date();
        const newFlowValue = prev.flowRate.current + (Math.random() - 0.5) * 5;
        const newPressureValue = prev.pressure.current + (Math.random() - 0.5) * 0.5;
        const newTempValue = prev.temperature.current + (Math.random() - 0.5) * 0.3;

        return {
          flowRate: {
            ...prev.flowRate,
            current: Number(newFlowValue.toFixed(1)),
            history: [...prev.flowRate.history.slice(1), { timestamp: now, value: newFlowValue }],
          },
          pressure: {
            ...prev.pressure,
            current: Number(newPressureValue.toFixed(1)),
            history: [...prev.pressure.history.slice(1), { timestamp: now, value: newPressureValue }],
          },
          temperature: {
            ...prev.temperature,
            current: Number(newTempValue.toFixed(1)),
            history: [...prev.temperature.history.slice(1), { timestamp: now, value: newTempValue }],
          },
        };
      });

      // Update agent timestamps
      setAgents(prev => prev.map(agent => ({
        ...agent,
        lastUpdate: new Date(),
      })));

      // Randomly update stats
      setStats(prev => ({
        ...prev,
        dataThroughput: Number((prev.dataThroughput + (Math.random() - 0.5) * 2).toFixed(1)),
      }));
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  const acknowledgeAlert = (alertId: string) => {
    setAlerts(prev => prev.map(alert => 
      alert.id === alertId 
        ? { ...alert, status: 'acknowledged' as const, acknowledgedAt: new Date() }
        : alert
    ));
  };

  const resolveAlert = (alertId: string) => {
    setAlerts(prev => prev.map(alert => 
      alert.id === alertId 
        ? { ...alert, status: 'resolved' as const, resolvedAt: new Date() }
        : alert
    ));
  };

  const runDigitalTwinSimulation = () => {
    setDigitalTwin(prev => ({ ...prev, simulationStatus: 'running' }));
    
    setTimeout(() => {
      setDigitalTwin(prev => ({
        ...prev,
        simulationStatus: 'completed',
        lastSimulationRun: new Date(),
        healthScore: Math.max(70, Math.min(100, prev.healthScore + (Math.random() - 0.5) * 5)),
      }));
    }, 3000);
  };

  return {
    sensors,
    segments,
    alerts,
    agents,
    metrics,
    digitalTwin,
    stats,
    acknowledgeAlert,
    resolveAlert,
    runDigitalTwinSimulation,
  };
}
