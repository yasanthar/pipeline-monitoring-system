"""
Data simulator for generating realistic sensor data
"""
import asyncio
import random
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from dataclasses import dataclass

from models.sensor import Sensor, SensorReading, SensorType, SensorStatus
from services.sensor_service import sensor_service
from services.websocket_manager import websocket_manager
from config.settings import settings
from config.logging_config import get_logger

logger = get_logger(__name__)


@dataclass
class SimulatedEvent:
    """Represents a simulated anomaly or event"""
    type: str  # "leak", "pressure_drop", "temperature_spike", etc.
    sensor_ids: List[str]
    start_time: datetime
    duration_seconds: float
    severity: str  # "minor", "moderate", "severe"
    parameters: Dict[str, Any]


class DataSimulator:
    """Generates realistic simulated sensor data"""
    
    def __init__(self):
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self._active_events: List[SimulatedEvent] = []
        self._event_lock = asyncio.Lock()
        self._sensor_baselines: Dict[str, float] = {}
        self._last_reading_time: Dict[str, datetime] = {}
        
        # Normal operating ranges by sensor type
        self._normal_ranges = {
            SensorType.PRESSURE: (75.0, 90.0),      # bar
            SensorType.FLOW: (4.0, 6.5),            # m³/s
            SensorType.TEMPERATURE: (25.0, 45.0),   # °C
            SensorType.ACOUSTIC: (25.0, 40.0),      # dB
            SensorType.GAS: (0.0, 10.0),            # ppm
        }
        
        # Noise factors for realistic variation
        self._noise_factors = {
            SensorType.PRESSURE: 2.0,
            SensorType.FLOW: 0.3,
            SensorType.TEMPERATURE: 1.5,
            SensorType.ACOUSTIC: 3.0,
            SensorType.GAS: 2.0,
        }
    
    async def start(self):
        """Start the data simulator"""
        if not settings.SIMULATION_ENABLED:
            logger.info("Data simulation is disabled")
            return
        
        self._running = True
        self._task = asyncio.create_task(self._simulation_loop())
        logger.info("DataSimulator started")
    
    async def stop(self):
        """Stop the data simulator"""
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        logger.info("DataSimulator stopped")
    
    async def _simulation_loop(self):
        """Main simulation loop"""
        # Initialize baselines
        sensors = await sensor_service.get_all_sensors()
        for sensor in sensors:
            self._sensor_baselines[sensor.id] = self._get_normal_value(sensor)
        
        while self._running:
            try:
                # Check for random event generation
                await self._maybe_create_random_event()
                
                # Process active events
                await self._process_active_events()
                
                # Generate readings for all sensors
                for sensor in sensors:
                    # Check if it's time for this sensor to produce a reading
                    last_time = self._last_reading_time.get(sensor.id, datetime.min)
                    interval = random.uniform(
                        settings.SENSOR_READING_INTERVAL_MIN,
                        settings.SENSOR_READING_INTERVAL_MAX
                    )
                    
                    if datetime.utcnow() - last_time >= timedelta(seconds=interval):
                        reading = await self._generate_reading(sensor)
                        await sensor_service.store_reading(reading)
                        await websocket_manager.broadcast_sensor_reading(reading)
                        self._last_reading_time[sensor.id] = datetime.utcnow()
                
                # Small delay to prevent CPU spinning
                await asyncio.sleep(0.1)
                
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in simulation loop: {e}")
                await asyncio.sleep(1)
    
    async def _generate_reading(self, sensor: Sensor) -> SensorReading:
        """Generate a reading for a sensor"""
        # Get baseline value
        baseline = self._sensor_baselines.get(sensor.id, self._get_normal_value(sensor))
        
        # Add normal noise
        noise = random.gauss(0, self._noise_factors.get(sensor.type, 1.0))
        value = baseline + noise
        
        # Apply any active events
        async with self._event_lock:
            for event in self._active_events:
                if sensor.id in event.sensor_ids:
                    value = self._apply_event_effect(value, event, sensor.type)
        
        # Clamp to sensor range
        value = max(sensor.min_value, min(sensor.max_value, value))
        
        # Determine status based on thresholds
        status = SensorStatus.ONLINE
        if sensor.critical_threshold:
            if sensor.type in [SensorType.GAS, SensorType.ACOUSTIC]:
                if value >= sensor.critical_threshold:
                    status = SensorStatus.ERROR
                elif value >= sensor.warning_threshold:
                    status = SensorStatus.MAINTENANCE
            else:
                if value >= sensor.critical_threshold or value <= sensor.min_value * 0.1:
                    status = SensorStatus.ERROR
                elif value >= sensor.warning_threshold:
                    status = SensorStatus.MAINTENANCE
        
        return SensorReading(
            sensor_id=sensor.id,
            timestamp=datetime.utcnow(),
            value=round(value, 3),
            unit=sensor.unit,
            status=status,
            latitude=sensor.latitude,
            longitude=sensor.longitude,
            metadata={
                "event_active": any(
                    sensor.id in e.sensor_ids for e in self._active_events
                )
            }
        )
    
    def _get_normal_value(self, sensor: Sensor) -> float:
        """Get a normal baseline value for a sensor type"""
        range_min, range_max = self._normal_ranges.get(
            sensor.type, 
            (sensor.normal_range_min, sensor.normal_range_max)
        )
        return random.uniform(range_min, range_max)
    
    async def _maybe_create_random_event(self):
        """Randomly create anomalous events"""
        # Check for leak event
        if random.random() < settings.LEAK_PROBABILITY:
            await self._create_leak_event()
        
        # Check for anomaly event
        elif random.random() < settings.ANOMALY_PROBABILITY:
            await self._create_anomaly_event()
    
    async def _create_leak_event(self):
        """Create a simulated leak event"""
        # Select random sensors near each other
        sensors = await sensor_service.get_all_sensors()
        if not sensors:
            return
        
        # Pick a location and find nearby sensors
        center_sensor = random.choice(sensors)
        nearby_sensors = [
            s for s in sensors 
            if abs(s.kilometer_marker - center_sensor.kilometer_marker) <= 5.0
        ]
        
        event = SimulatedEvent(
            type="leak",
            sensor_ids=[s.id for s in nearby_sensors],
            start_time=datetime.utcnow(),
            duration_seconds=random.uniform(60, 300),
            severity=random.choice(["moderate", "severe"]),
            parameters={
                "pressure_drop": random.uniform(10, 30),
                "flow_increase": random.uniform(0.5, 2.0),
                "acoustic_spike": random.uniform(20, 40),
                "gas_release": random.uniform(50, 200)
            }
        )
        
        async with self._event_lock:
            self._active_events.append(event)
        
        logger.warning(
            f"Simulated LEAK event created at KM {center_sensor.kilometer_marker}",
            affected_sensors=len(nearby_sensors),
            severity=event.severity
        )
        
        await websocket_manager.broadcast_system_message(
            f"SIMULATION: Leak detected near {center_sensor.location}",
            level="warning"
        )
    
    async def _create_anomaly_event(self):
        """Create a simulated anomaly event"""
        event_types = ["pressure_drop", "temperature_spike", "flow_decrease", "acoustic_anomaly"]
        event_type = random.choice(event_types)
        
        sensors = await sensor_service.get_all_sensors()
        if not sensors:
            return
        
        # Select 1-3 random sensors
        affected = random.sample(sensors, min(random.randint(1, 3), len(sensors)))
        
        parameters = {}
        if event_type == "pressure_drop":
            parameters["drop_amount"] = random.uniform(5, 20)
        elif event_type == "temperature_spike":
            parameters["spike_amount"] = random.uniform(10, 30)
        elif event_type == "flow_decrease":
            parameters["decrease_amount"] = random.uniform(0.5, 2.0)
        elif event_type == "acoustic_anomaly":
            parameters["noise_increase"] = random.uniform(15, 35)
        
        event = SimulatedEvent(
            type=event_type,
            sensor_ids=[s.id for s in affected],
            start_time=datetime.utcnow(),
            duration_seconds=random.uniform(30, 120),
            severity=random.choice(["minor", "moderate"]),
            parameters=parameters
        )
        
        async with self._event_lock:
            self._active_events.append(event)
        
        logger.info(
            f"Simulated {event_type.upper()} anomaly created",
            affected_sensors=len(affected)
        )
    
    async def _process_active_events(self):
        """Clean up expired events"""
        async with self._event_lock:
            now = datetime.utcnow()
            expired = [
                e for e in self._active_events 
                if (now - e.start_time).total_seconds() > e.duration_seconds
            ]
            for e in expired:
                self._active_events.remove(e)
                logger.info(f"Event {e.type} expired")
    
    def _apply_event_effect(
        self, 
        value: float, 
        event: SimulatedEvent, 
        sensor_type: SensorType
    ) -> float:
        """Apply event effects to sensor value"""
        # Calculate event progress (0 to 1)
        elapsed = (datetime.utcnow() - event.start_time).total_seconds()
        progress = min(1.0, elapsed / event.duration_seconds)
        
        # Apply effects based on event type and sensor type
        if event.type == "leak":
            if sensor_type == SensorType.PRESSURE:
                value -= event.parameters.get("pressure_drop", 10) * (1 - progress * 0.5)
            elif sensor_type == SensorType.FLOW:
                value += event.parameters.get("flow_increase", 1.0) * np.sin(progress * np.pi)
            elif sensor_type == SensorType.ACOUSTIC:
                value += event.parameters.get("acoustic_spike", 30) * (1 - progress * 0.3)
            elif sensor_type == SensorType.GAS:
                value += event.parameters.get("gas_release", 100) * (1 - progress * 0.5)
        
        elif event.type == "pressure_drop":
            if sensor_type == SensorType.PRESSURE:
                value -= event.parameters.get("drop_amount", 10) * (1 - progress)
        
        elif event.type == "temperature_spike":
            if sensor_type == SensorType.TEMPERATURE:
                value += event.parameters.get("spike_amount", 20) * (1 - progress * 0.5)
        
        elif event.type == "flow_decrease":
            if sensor_type == SensorType.FLOW:
                value -= event.parameters.get("decrease_amount", 1.0) * (1 - progress)
        
        elif event.type == "acoustic_anomaly":
            if sensor_type == SensorType.ACOUSTIC:
                value += event.parameters.get("noise_increase", 25) * np.sin(progress * np.pi)
        
        return value
    
    async def inject_test_event(self, event_type: str, sensor_id: Optional[str] = None):
        """Manually inject a test event"""
        sensors = await sensor_service.get_all_sensors()
        if not sensors:
            return
        
        if sensor_id:
            target = [s for s in sensors if s.id == sensor_id]
            if not target:
                target = [random.choice(sensors)]
        else:
            target = [random.choice(sensors)]
        
        event = SimulatedEvent(
            type=event_type,
            sensor_ids=[s.id for s in target],
            start_time=datetime.utcnow(),
            duration_seconds=60,
            severity="severe",
            parameters={"test": True}
        )
        
        async with self._event_lock:
            self._active_events.append(event)
        
        logger.info(f"Test event {event_type} injected for sensor {target[0].id}")


# Global data simulator instance
data_simulator = DataSimulator()
