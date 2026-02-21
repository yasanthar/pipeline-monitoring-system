import { Routes, Route } from 'react-router-dom';
import { Dashboard } from '@/components/Dashboard';
import { PipelineMap } from '@/components/PipelineMap';
import { GoogleMapComponent } from '@/components/GoogleMap';
import { MetricsPanel } from '@/components/MetricsPanel';
import { AlertsPanel } from '@/components/AlertsPanel';
import { AgentStatus } from '@/components/AgentStatus';
import { SensorTable } from '@/components/SensorTable';
import { DigitalTwinPanel } from '@/components/DigitalTwinPanel';
import { TelegramSettings } from '@/components/TelegramSettings';
import { useRealtimeData } from '@/hooks/useRealtimeData';

function App() {
  const {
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
  } = useRealtimeData();

  return (
    <Routes>
      <Route path="/" element={<Dashboard stats={stats} />}>
        <Route 
          index 
          element={
            <div className="space-y-6">
              <MetricsPanel metrics={metrics} />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <PipelineMap 
                    segments={segments} 
                    sensors={sensors}
                    alerts={alerts}
                  />
                </div>
                <div className="space-y-6">
                  <AgentStatus agents={agents} />
                  <AlertsPanel 
                    alerts={alerts} 
                    onAcknowledge={acknowledgeAlert}
                    onResolve={resolveAlert}
                    compact
                  />
                </div>
              </div>
            </div>
          } 
        />
        <Route 
          path="pipelines" 
          element={
            <PipelineMap 
              segments={segments} 
              sensors={sensors}
              alerts={alerts}
              fullWidth
            />
          } 
        />
        <Route 
          path="sensors" 
          element={<SensorTable sensors={sensors} />} 
        />
        <Route 
          path="alerts" 
          element={
            <AlertsPanel 
              alerts={alerts} 
              onAcknowledge={acknowledgeAlert}
              onResolve={resolveAlert}
            />
          } 
        />
        <Route 
          path="digital-twin" 
          element={
            <DigitalTwinPanel 
              state={digitalTwin} 
              segments={segments}
              onRunSimulation={runDigitalTwinSimulation}
            />
          } 
        />
        <Route 
          path="analytics" 
          element={<MetricsPanel metrics={metrics} expanded />} 
        />
        <Route 
          path="map" 
          element={
            <div className="h-[calc(100vh-120px)]">
              <GoogleMapComponent fullWidth />
            </div>
          } 
        />
        <Route 
          path="settings" 
          element={
            <div className="max-w-2xl mx-auto">
              <TelegramSettings />
            </div>
          } 
        />
      </Route>
    </Routes>
  );
}

export default App;
