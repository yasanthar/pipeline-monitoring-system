"""
Sensor data management service
"""
import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Any
from collections import defaultdict
import numpy as np

from models.sensor import Sensor, SensorReading, SensorType, SensorStatus, SensorSummary
from config.settings import settings
from config.logging_config import get_logger

logger = get_logger(__name__)


class SensorService:
    """Service for managing sensor data and operations"""
    
    def __init__(self):
        self._sensors: Dict[str, Sensor] = {}
        self._readings_buffer: Dict[str, List[SensorReading]] = defaultdict(list)
        self._max_buffer_size = 1000
        self._lock = asyncio.Lock()
        logger.info("SensorService initialized")
    
    async def initialize_sensors(self):
        """Initialize the sensor network with simulated sensors"""
        async with self._lock:
            await self._create_pressure_sensors()
            await self._create_flow_sensors()
            await self._create_temperature_sensors()
            await self._create_acoustic_sensors()
            await self._create_gas_sensors()
        
        logger.info(f"Initialized {len(self._sensors)} sensors")
    
    async def _create_pressure_sensors(self):
        """Create pressure sensors along the pipeline"""
        spacing = settings.PIPELINE_TOTAL_LENGTH_KM / (settings.NUM_PRESSURE_SENSORS - 1)
        
        for i in range(settings.NUM_PRESSURE_SENSORS):
            km = i * spacing
            sensor = Sensor(
                name=f"Pressure Sensor {i+1:02d}",
                type=SensorType.PRESSURE,
                location=f"KM {km:.1f}",
                latitude=45.5 + (km * 0.001),  # Simulated coordinates
                longitude=-75.7 + (km * 0.0005),
                kilometer_marker=km,
                unit="bar",
                min_value=0.0,
                max_value=settings.PIPELINE_MAX_PRESSURE_BAR * 1.2,
                normal_range_min=60.0,
                normal_range_max=95.0,
                warning_threshold=100.0,
                critical_threshold=110.0,
                firmware_version="2.1.0"
            )
            self._sensors[sensor.id] = sensor
    
    async def _create_flow_sensors(self):
        """Create flow sensors at key points"""
        spacing = settings.PIPELINE_TOTAL_LENGTH_KM / (settings.NUM_FLOW_SENSORS - 1)
        
        for i in range(settings.NUM_FLOW_SENSORS):
            km = i * spacing
            sensor = Sensor(
                name=f"Flow Sensor {i+1:02d}",
                type=SensorType.FLOW,
                location=f"KM {km:.1f} - Flow Station",
                latitude=45.5 + (km * 0.001),
                longitude=-75.7 + (km * 0.0005),
                kilometer_marker=km,
                unit="m³/s",
                min_value=0.0,
                max_value=10.0,
                normal_range_min=2.0,
                normal_range_max=8.0,
                warning_threshold=9.0,
                critical_threshold=9.5,
                firmware_version="1.8.2"
            )
            self._sensors[sensor.id] = sensor
    
    async def _create_temperature_sensors(self):
        """Create temperature sensors"""
        spacing = settings.PIPELINE_TOTAL_LENGTH_KM / (settings.NUM_TEMPERATURE_SENSORS - 1)
        
        for i in range(settings.NUM_TEMPERATURE_SENSORS):
            km = i * spacing
            sensor = Sensor(
                name=f"Temperature Sensor {i+1:02d}",
                type=SensorType.TEMPERATURE,
                location=f"KM {km:.1f}",
                latitude=45.5 + (km * 0.001),
                longitude=-75.7 + (km * 0.0005),
                kilometer_marker=km,
                unit="°C",
                min_value=-40.0,
                max_value=150.0,
                normal_range_min=10.0,
                normal_range_max=60.0,
                warning_threshold=70.0,
                critical_threshold=85.0,
                firmware_version="3.0.1"
            )
            self._sensors[sensor.id] = sensor
    
    async def _create_acoustic_sensors(self):
        """Create acoustic sensors for leak detection"""
        spacing = settings.PIPELINE_TOTAL_LENGTH_KM / (settings.NUM_ACOUSTIC_SENSORS - 1)
        
        for i in range(settings.NUM_ACOUSTIC_SENSORS):
            km = i * spacing
            sensor = Sensor(
                name=f"Acoustic Sensor {i+1:02d}",
                type=SensorType.ACOUSTIC,
                location=f"KM {km:.1f} - Acoustic Monitor",
                latitude=45.5 + (km * 0.001),
                longitude=-75.7 + (km * 0.0005),
                kilometer_marker=km,
                unit="dB",
                min_value=0.0,
                max_value=120.0,
                normal_range_min=20.0,
                normal_range_max=50.0,
                warning_threshold=65.0,
                critical_threshold=80.0,
                firmware_version="1.5.0"
            )
            self._sensors[sensor.id] = sensor
    
    async def _create_gas_sensors(self):
        """Create gas detection sensors"""
        spacing = settings.PIPELINE_TOTAL_LENGTH_KM / (settings.NUM_GAS_SENSORS - 1)
        
        for i in range(settings.NUM_GAS_SENSORS):
            km = i * spacing
            sensor = Sensor(
                name=f"Gas Sensor {i+1:02d}",
                type=SensorType.GAS,
                location=f"KM {km:.1f} - Gas Monitor",
                latitude=45.5 + (km * 0.001),
                longitude=-75.7 + (km * 0.0005),
                kilometer_marker=km,
                unit="ppm",
                min_value=0.0,
                max_value=10000.0,
                normal_range_min=0.0,
                normal_range_max=50.0,
                warning_threshold=100.0,
                critical_threshold=500.0,
                firmware_version="2.3.0"
            )
            self._sensors[sensor.id] = sensor
    
    async def get_all_sensors(self) -> List[Sensor]:
        """Get all sensors"""
        async with self._lock:
            return list(self._sensors.values())
    
    async def get_sensor_by_id(self, sensor_id: str) -> Optional[Sensor]:
        """Get a specific sensor by ID"""
        async with self._lock:
            return self._sensors.get(sensor_id)
    
    async def get_sensors_by_type(self, sensor_type: SensorType) -> List[Sensor]:
        """Get sensors filtered by type"""
        async with self._lock:
            return [
                s for s in self._sensors.values() 
                if s.type == sensor_type
            ]
    
    async def get_sensors_by_status(self, status: SensorStatus) -> List[Sensor]:
        """Get sensors filtered by status"""
        async with self._lock:
            return [
                s for s in self._sensors.values() 
                if s.status == status
            ]
    
    async def store_reading(self, reading: SensorReading) -> None:
        """Store a sensor reading"""
        async with self._lock:
            # Update sensor's last reading
            if reading.sensor_id in self._sensors:
                self._sensors[reading.sensor_id].last_reading = reading
            
            # Buffer the reading
            buffer = self._readings_buffer[reading.sensor_id]
            buffer.append(reading)
            
            # Trim buffer if too large
            if len(buffer) > self._max_buffer_size:
                self._readings_buffer[reading.sensor_id] = buffer[-self._max_buffer_size:]
    
    async def get_recent_readings(
        self, 
        sensor_id: str, 
        minutes: int = 60
    ) -> List[SensorReading]:
        """Get recent readings for a sensor"""
        async with self._lock:
            cutoff = datetime.utcnow() - timedelta(minutes=minutes)
            buffer = self._readings_buffer.get(sensor_id, [])
            return [r for r in buffer if r.timestamp >= cutoff]
    
    async def get_sensor_summary(self, sensor_id: str) -> Optional[SensorSummary]:
        """Get summary statistics for a sensor"""
        async with self._lock:
            sensor = self._sensors.get(sensor_id)
            if not sensor:
                return None
            
            readings = await self.get_recent_readings(sensor_id, 1440)  # 24 hours
            
            if not readings:
                return SensorSummary(
                    sensor_id=sensor_id,
                    type=sensor.type,
                    current_value=0.0,
                    average_24h=0.0,
                    min_24h=0.0,
                    max_24h=0.0,
                    status=sensor.status
                )
            
            values = [r.value for r in readings]
            
            # Count anomalies (values outside normal range)
            anomaly_count = sum(
                1 for r in readings 
                if r.value < sensor.normal_range_min 
                or r.value > sensor.normal_range_max
            )
            
            return SensorSummary(
                sensor_id=sensor_id,
                type=sensor.type,
                current_value=readings[-1].value if readings else 0.0,
                average_24h=np.mean(values),
                min_24h=min(values),
                max_24h=max(values),
                status=sensor.status,
                anomaly_count_24h=anomaly_count
            )
    
    async def update_sensor_status(
        self, 
        sensor_id: str, 
        status: SensorStatus
    ) -> Optional[Sensor]:
        """Update sensor status"""
        async with self._lock:
            if sensor_id in self._sensors:
                self._sensors[sensor_id].status = status
                return self._sensors[sensor_id]
            return None
    
    async def get_sensor_count(self) -> Dict[str, int]:
        """Get count of sensors by status and type"""
        async with self._lock:
            by_status = defaultdict(int)
            by_type = defaultdict(int)
            
            for sensor in self._sensors.values():
                by_status[sensor.status.value] += 1
                by_type[sensor.type.value] += 1
            
            return {
                "total": len(self._sensors),
                "by_status": dict(by_status),
                "by_type": dict(by_type)
            }


# Global sensor service instance
sensor_service = SensorService()
