import { useState, useEffect, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Polyline, Marker, InfoWindow } from '@react-google-maps/api';
import { cn } from '@/lib/utils';
import { MapPin, AlertTriangle } from 'lucide-react';

const containerStyle = {
  width: '100%',
  height: '100%'
};

const mapOptions = {
  mapTypeId: 'satellite' as const,
  streetViewControl: false,
  mapTypeControl: true,
  fullscreenControl: true,
  zoomControl: true,
  gestureHandling: 'cooperative'
};

interface Segment {
  id: string;
  name: string;
  start: { lat: number; lng: number };
  end: { lat: number; lng: number };
  status: 'healthy' | 'warning' | 'critical' | 'offline' | 'maintenance';
  length_km: number;
  diameter_mm?: number;
}

interface Sensor {
  id: string;
  name: string;
  type: string;
  position: { lat: number; lng: number };
  status: 'online' | 'offline' | 'maintenance' | 'error';
  kilometer_marker: number;
}

interface MapData {
  center: { lat: number; lng: number };
  zoom: number;
  segments: Segment[];
  sensors: Sensor[];
}

interface GoogleMapComponentProps {
  fullWidth?: boolean;
}

export function GoogleMapComponent({ fullWidth = false }: GoogleMapComponentProps) {
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [selectedSegment, setSelectedSegment] = useState<Segment | null>(null);
  const [selectedSensor, setSelectedSensor] = useState<Sensor | null>(null);
  
  const apiKey = (import.meta as unknown as { env: Record<string, string> }).env.VITE_GOOGLE_MAPS_API_KEY || '';
  
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
    libraries: ['geometry']
  });
  
  useEffect(() => {
    fetch('/api/map/data')
      .then(r => r.json())
      .then(setMapData)
      .catch(console.error);
  }, []);
  
  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'healthy':
      case 'online':
        return '#22c55e';
      case 'warning':
        return '#f59e0b';
      case 'critical':
      case 'error':
        return '#ef4444';
      case 'offline':
        return '#64748b';
      case 'maintenance':
        return '#3b82f6';
      default:
        return '#64748b';
    }
  };
  
  const onLoad = useCallback(() => {
    // Map loaded
  }, []);
  
  const onUnmount = useCallback(() => {
    // Map unmounted
  }, []);
  
  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full bg-surface-900 rounded-xl">
        <div className="text-center p-8">
          <AlertTriangle className="w-12 h-12 text-status-warning mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-white mb-2">Map Load Error</h3>
          <p className="text-sm text-surface-400">Failed to load Google Maps. Check your API key.</p>
        </div>
      </div>
    );
  }
  
  if (!isLoaded || !mapData) {
    return (
      <div className="flex items-center justify-center h-full bg-surface-900 rounded-xl">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-accent-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-surface-400">Loading map...</p>
        </div>
      </div>
    );
  }
  
  return (
    <div className={cn(
      "card-industrial overflow-hidden flex flex-col",
      fullWidth && "h-full"
    )}>
      <div className="flex items-center justify-between p-4 border-b border-surface-800">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-industrial-500 to-industrial-700 flex items-center justify-center shadow-lg">
            <MapPin className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white text-base">Pipeline Network</h3>
            <p className="text-xs text-surface-500">
              {mapData.segments.length} segments • {mapData.sensors.length} sensors
            </p>
          </div>
        </div>
        
        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-surface-400">Healthy</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-500" />
            <span className="text-xs text-surface-400">Warning</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs text-surface-400">Critical</span>
          </div>
        </div>
      </div>
      
      <div className={cn("flex-1 relative", fullWidth ? "h-[calc(100%-80px)]" : "h-[500px]")}>
        <GoogleMap
          mapContainerStyle={containerStyle}
          center={mapData.center}
          zoom={mapData.zoom}
          options={mapOptions}
          onLoad={onLoad}
          onUnmount={onUnmount}
        >
          {mapData.segments.map((segment) => (
            <Polyline
              key={segment.id}
              path={[segment.start, segment.end]}
              options={{
                strokeColor: getStatusColor(segment.status),
                strokeWeight: 6,
                strokeOpacity: 0.8,
                clickable: true
              }}
              onClick={() => {
                setSelectedSegment(segment);
                setSelectedSensor(null);
              }}
            />
          ))}
          
          {mapData.segments.map((segment) => (
            <Marker
              key={`marker-${segment.id}`}
              position={segment.start}
              icon={{
                path: google.maps.SymbolPath.CIRCLE,
                scale: 8,
                fillColor: getStatusColor(segment.status),
                fillOpacity: 1,
                strokeWeight: 2,
                strokeColor: '#ffffff'
              }}
              onClick={() => {
                setSelectedSegment(segment);
                setSelectedSensor(null);
              }}
            />
          ))}
          
          {mapData.sensors.map((sensor) => (
            <Marker
              key={sensor.id}
              position={sensor.position}
              icon={{
                path: google.maps.SymbolPath.CIRCLE,
                scale: sensor.status === 'online' ? 10 : 7,
                fillColor: getStatusColor(sensor.status),
                fillOpacity: 1,
                strokeWeight: 2,
                strokeColor: '#ffffff'
              }}
              onClick={() => {
                setSelectedSensor(sensor);
                setSelectedSegment(null);
              }}
            />
          ))}
          
          {selectedSegment && (
            <InfoWindow
              position={{
                lat: (selectedSegment.start.lat + selectedSegment.end.lat) / 2,
                lng: (selectedSegment.start.lng + selectedSegment.end.lng) / 2
              }}
              onCloseClick={() => setSelectedSegment(null)}
            >
              <div className="p-2 min-w-[200px]">
                <h3 className="font-bold text-gray-900 mb-2">{selectedSegment.name}</h3>
                <div className="space-y-1 text-sm">
                  <p><span className="text-gray-500">Length:</span> {selectedSegment.length_km} km</p>
                  <p><span className="text-gray-500">Status:</span> {selectedSegment.status}</p>
                </div>
              </div>
            </InfoWindow>
          )}
          
          {selectedSensor && (
            <InfoWindow
              position={selectedSensor.position}
              onCloseClick={() => setSelectedSensor(null)}
            >
              <div className="p-2 min-w-[180px]">
                <h3 className="font-bold text-gray-900">{selectedSensor.name}</h3>
                <p className="text-sm text-gray-500">Type: {selectedSensor.type}</p>
                <p className="text-sm text-gray-500">Status: {selectedSensor.status}</p>
              </div>
            </InfoWindow>
          )}
        </GoogleMap>
      </div>
    </div>
  );
}
