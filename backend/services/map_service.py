"""
Map Data Service for Geographic Pipeline Visualization
"""
from typing import List, Dict, Optional
from datetime import datetime

from models.pipeline import PipelineSegment, PipelineStatus, SegmentStatus
from models.sensor import Sensor, SensorType, SensorStatus
from config.logging_config import get_logger

logger = get_logger(__name__)


# Sample pipeline coordinates for Sri Lanka (Colombo-Katunayake corridor)
SAMPLE_SEGMENTS = [
    {
        "name": "Segment A - Port to Peliyagoda",
        "start_kilometer": 0.0,
        "end_kilometer": 4.2,
        "length_km": 4.2,
        "start_latitude": 6.9271,
        "start_longitude": 79.8612,
        "end_latitude": 6.9635,
        "end_longitude": 79.8945,
        "diameter_mm": 914.0,
        "material": "Steel X65",
        "max_operating_pressure_bar": 100.0,
        "status": "healthy"
    },
    {
        "name": "Segment B - Peliyagoda to Wattala",
        "start_kilometer": 4.2,
        "end_kilometer": 7.8,
        "length_km": 3.6,
        "start_latitude": 6.9635,
        "start_longitude": 79.8945,
        "end_latitude": 6.9901,
        "end_longitude": 79.8899,
        "diameter_mm": 914.0,
        "material": "Steel X65",
        "max_operating_pressure_bar": 100.0,
        "status": "healthy"
    },
    {
        "name": "Segment C - Wattala to Katunayake",
        "start_kilometer": 7.8,
        "end_kilometer": 28.5,
        "length_km": 20.7,
        "start_latitude": 6.9901,
        "start_longitude": 79.8899,
        "end_latitude": 7.1695,
        "end_longitude": 79.8884,
        "diameter_mm": 914.0,
        "material": "Steel X65",
        "max_operating_pressure_bar": 100.0,
        "status": "warning"
    }
]

SAMPLE_SENSORS = [
    {"name": "Pressure Sensor P-01", "type": "pressure", "lat": 6.9350, "lng": 79.8680, "km": 1.0, "status": "online"},
    {"name": "Flow Sensor F-01", "type": "flow", "lat": 6.9450, "lng": 79.8780, "km": 2.5, "status": "online"},
    {"name": "Temperature Sensor T-01", "type": "temperature", "lat": 6.9550, "lng": 79.8880, "km": 3.5, "status": "online"},
    {"name": "Pressure Sensor P-02", "type": "pressure", "lat": 6.9680, "lng": 79.8950, "km": 5.0, "status": "online"},
    {"name": "Flow Sensor F-02", "type": "flow", "lat": 6.9780, "lng": 79.8920, "km": 6.5, "status": "calibrating"},
    {"name": "Acoustic Sensor A-01", "type": "acoustic", "lat": 6.9950, "lng": 79.8900, "km": 8.5, "status": "online"},
    {"name": "Pressure Sensor P-03", "type": "pressure", "lat": 7.0200, "lng": 79.8890, "km": 12.0, "status": "online"},
    {"name": "Temperature Sensor T-02", "type": "temperature", "lat": 7.0500, "lng": 79.8890, "km": 16.0, "status": "online"},
    {"name": "Flow Sensor F-03", "type": "flow", "lat": 7.0800, "lng": 79.8885, "km": 19.0, "status": "online"},
    {"name": "Gas Sensor G-01", "type": "gas", "lat": 7.1100, "lng": 79.8885, "km": 22.0, "status": "online"},
    {"name": "Pressure Sensor P-04", "type": "pressure", "lat": 7.1400, "lng": 79.8885, "km": 25.0, "status": "error"},
    {"name": "Acoustic Sensor A-02", "type": "acoustic", "lat": 7.1600, "lng": 79.8884, "km": 27.5, "status": "online"},
]


class MapService:
    """Service for managing geographic pipeline data"""
    
    def __init__(self):
        self.segments: List[PipelineSegment] = []
        self.sensors: List[Sensor] = []
        self._initialized = False
    
    async def initialize(self):
        """Initialize with sample data"""
        if self._initialized:
            return
        
        # Create segments from sample data
        for seg_data in SAMPLE_SEGMENTS:
            segment = PipelineSegment(
                name=seg_data["name"],
                start_kilometer=seg_data["start_kilometer"],
                end_kilometer=seg_data["end_kilometer"],
                length_km=seg_data["length_km"],
                start_latitude=seg_data["start_latitude"],
                start_longitude=seg_data["start_longitude"],
                end_latitude=seg_data["end_latitude"],
                end_longitude=seg_data["end_longitude"],
                diameter_mm=seg_data["diameter_mm"],
                material=seg_data["material"],
                max_operating_pressure_bar=seg_data["max_operating_pressure_bar"],
                status=SegmentStatus(seg_data["status"]),
                installation_date=datetime(2020, 1, 15)
            )
            self.segments.append(segment)
        
        # Create sample sensors
        sensor_type_map = {
            "pressure": SensorType.PRESSURE,
            "flow": SensorType.FLOW,
            "temperature": SensorType.TEMPERATURE,
            "acoustic": SensorType.ACOUSTIC,
            "gas": SensorType.GAS
        }
        
        for i, sensor_data in enumerate(SAMPLE_SENSORS):
            sensor = Sensor(
                id=f"SENS-{i+1:03d}",
                name=sensor_data["name"],
                type=sensor_type_map.get(sensor_data["type"], SensorType.PRESSURE),
                location=sensor_data["name"].replace(" Sensor", " Station"),
                latitude=sensor_data["lat"],
                longitude=sensor_data["lng"],
                kilometer_marker=sensor_data["km"],
                status=SensorStatus(sensor_data["status"]),
                unit="bar" if sensor_data["type"] == "pressure" else "m³/s" if sensor_data["type"] == "flow" else "°C",
                min_value=0.0,
                max_value=100.0,
                normal_range_min=10.0,
                normal_range_max=90.0
            )
            self.sensors.append(sensor)
        
        self._initialized = True
        logger.info(f"Map service initialized with {len(self.segments)} segments and {len(self.sensors)} sensors")
    
    def get_center_coordinates(self) -> Dict[str, float]:
        """Get map center coordinates"""
        return {"lat": 6.98, "lng": 79.88}
    
    def get_zoom_level(self) -> int:
        """Get recommended zoom level"""
        return 11
    
    def get_bounds(self) -> Dict[str, float]:
        """Get map bounds"""
        return {
            "north": 7.20,
            "south": 6.85,
            "east": 79.95,
            "west": 79.80
        }
    
    async def get_all_segments(self) -> List[PipelineSegment]:
        """Get all pipeline segments"""
        return self.segments
    
    async def get_all_sensors(self) -> List[Sensor]:
        """Get all sensors"""
        return self.sensors
    
    async def get_segments_geojson(self) -> Dict:
        """Get all segments as GeoJSON FeatureCollection"""
        features = []
        for segment in self.segments:
            features.append({
                "type": "Feature",
                "properties": {
                    "id": segment.id,
                    "name": segment.name,
                    "status": segment.status.value,
                    "length_km": segment.length_km,
                    "diameter_mm": segment.diameter_mm,
                    "pressure": segment.current_pressure_bar,
                    "flow_rate": segment.flow_rate_m3s
                },
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [segment.start_longitude, segment.start_latitude],
                        [segment.end_longitude, segment.end_latitude]
                    ]
                }
            })
        
        return {
            "type": "FeatureCollection",
            "features": features
        }
    
    async def get_sensors_geojson(self) -> Dict:
        """Get all sensors as GeoJSON FeatureCollection"""
        features = []
        for sensor in self.sensors:
            features.append({
                "type": "Feature",
                "properties": {
                    "id": sensor.id,
                    "name": sensor.name,
                    "type": sensor.type.value,
                    "status": sensor.status.value,
                    "unit": sensor.unit,
                    "kilometer_marker": sensor.kilometer_marker
                },
                "geometry": {
                    "type": "Point",
                    "coordinates": [sensor.longitude, sensor.latitude]
                }
            })
        
        return {
            "type": "FeatureCollection",
            "features": features
        }
    
    async def get_segment_by_id(self, segment_id: str) -> Optional[PipelineSegment]:
        """Get segment by ID"""
        for segment in self.segments:
            if segment.id == segment_id:
                return segment
        return None
    
    async def get_map_data(self) -> Dict:
        """Get complete map data"""
        return {
            "center": self.get_center_coordinates(),
            "zoom": self.get_zoom_level(),
            "bounds": self.get_bounds(),
            "segments": [
                {
                    "id": seg.id,
                    "name": seg.name,
                    "start": {"lat": seg.start_latitude, "lng": seg.start_longitude},
                    "end": {"lat": seg.end_latitude, "lng": seg.end_longitude},
                    "status": seg.status.value,
                    "length_km": seg.length_km,
                    "diameter_mm": seg.diameter_mm
                }
                for seg in self.segments
            ],
            "sensors": [
                {
                    "id": sens.id,
                    "name": sens.name,
                    "type": sens.type.value,
                    "position": {"lat": sens.latitude, "lng": sens.longitude},
                    "status": sens.status.value,
                    "kilometer_marker": sens.kilometer_marker
                }
                for sens in self.sensors
            ]
        }


# Global instance
map_service = MapService()
