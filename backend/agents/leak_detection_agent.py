"""
Leak Detection Agent
Real-time analysis of sensor data to detect pipeline leaks
"""
import asyncio
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple
from collections import deque
import numpy as np

from agents.base_agent import BaseAgent, AgentStatus
from models.sensor import SensorType, SensorReading
from models.alert import Alert, AlertType, AlertSeverity, AlertSource
from services.sensor_service import sensor_service
from services.alert_service import alert_service
from services.websocket_manager import websocket_manager
from config.logging_config import get_logger

logger = get_logger(__name__)


class LeakDetectionAgent(BaseAgent):
    """
    AI Agent for real-time leak detection
    
    Monitors pressure, flow, acoustic, and gas sensors to detect
    anomalies indicative of pipeline leaks.
    """
    
    def __init__(self):
        super().__init__(
            agent_id="leak_detection",
            name="Leak Detection Agent",
            description="Real-time analysis of sensor data to detect pipeline leaks"
        )
        
        # Detection configuration
        self._config = {
            "pressure_drop_threshold": 10.0,  # bar
            "pressure_drop_rate": 2.0,        # bar/min
            "flow_deviation_threshold": 20.0,  # percent
            "acoustic_threshold": 60.0,       # dB
            "gas_threshold": 100.0,           # ppm
            "correlation_window_seconds": 300,  # 5 minutes
            "confirmation_threshold": 0.75    # Confidence threshold
        }
        
        # Sliding window for recent readings
        self._reading_buffer: Dict[str, deque] = {}
        self._buffer_lock = asyncio.Lock()
        
        # Active leak detections
        self._active_leaks: Dict[str, Dict] = {}
    
    def _get_interval(self) -> float:
        return 5.0  # Run every 5 seconds
    
    async def _process(self):
        """Main leak detection logic"""
        try:
            # Get recent sensor readings
            recent_readings = await self._get_recent_readings()
            
            if not recent_readings:
                return
            
            # Update reading buffer
            await self._update_buffer(recent_readings)
            
            # Perform leak detection analysis
            leak_candidates = await self._analyze_for_leaks()
            
            # Confirm and report leaks
            for candidate in leak_candidates:
                await self._confirm_and_report_leak(candidate)
            
            # Update existing leak tracking
            await self._update_active_leaks()
            
        except Exception as e:
            logger.error(f"Error in leak detection: {e}")
            raise
    
    async def _get_recent_readings(self) -> List[SensorReading]:
        """Get recent sensor readings from all sensors"""
        readings = []
        sensors = await sensor_service.get_all_sensors()
        
        for sensor in sensors:
            if sensor.type in [
                SensorType.PRESSURE,
                SensorType.FLOW,
                SensorType.ACOUSTIC,
                SensorType.GAS
            ]:
                recent = await sensor_service.get_recent_readings(
                    sensor.id, 
                    limit=10
                )
                readings.extend(recent)
        
        return readings
    
    async def _update_buffer(self, readings: List[SensorReading]):
        """Update the sliding window buffer with new readings"""
        async with self._buffer_lock:
            for reading in readings:
                if reading.sensor_id not in self._reading_buffer:
                    self._reading_buffer[reading.sensor_id] = deque(
                        maxlen=100
                    )
                self._reading_buffer[reading.sensor_id].append(reading)
    
    async def _analyze_for_leaks(self) -> List[Dict]:
        """Analyze buffered readings for leak signatures"""
        candidates = []
        
        async with self._buffer_lock:
            # Group sensors by kilometer marker (approximate location)
            location_sensors: Dict[float, Dict[SensorType, List[SensorReading]]] = {}
            
            for sensor_id, readings in self._reading_buffer.items():
                if len(readings) < 5:
                    continue
                
                sensor = await sensor_service.get_sensor_by_id(sensor_id)
                if not sensor:
                    continue
                
                # Group by approximate location (round to nearest km)
                location_key = round(sensor.kilometer_marker)
                
                if location_key not in location_sensors:
                    location_sensors[location_key] = {}
                
                if sensor.type not in location_sensors[location_key]:
                    location_sensors[location_key][sensor.type] = []
                
                location_sensors[location_key][sensor.type].extend(readings)
            
            # Analyze each location for leak signatures
            for location_km, sensors in location_sensors.items():
                leak_score = 0.0
                indicators = []
                
                # Check for pressure drop
                if SensorType.PRESSURE in sensors:
                    pressure_readings = sensors[SensorType.PRESSURE]
                    pressure_drop = self._analyze_pressure_drop(pressure_readings)
                    if pressure_drop["detected"]:
                        leak_score += 0.3
                        indicators.append(f"pressure_drop:{pressure_drop['magnitude']:.1f}bar")
                
                # Check for flow deviation
                if SensorType.FLOW in sensors:
                    flow_readings = sensors[SensorType.FLOW]
                    flow_dev = self._analyze_flow_deviation(flow_readings)
                    if flow_dev["detected"]:
                        leak_score += 0.2
                        indicators.append(f"flow_deviation:{flow_dev['deviation']:.1f}%")
                
                # Check for acoustic signature
                if SensorType.ACOUSTIC in sensors:
                    acoustic_readings = sensors[SensorType.ACOUSTIC]
                    acoustic = self._analyze_acoustic(acoustic_readings)
                    if acoustic["detected"]:
                        leak_score += 0.25
                        indicators.append(f"acoustic_anomaly:{acoustic['level']:.1f}dB")
                
                # Check for gas detection
                if SensorType.GAS in sensors:
                    gas_readings = sensors[SensorType.GAS]
                    gas = self._analyze_gas(gas_readings)
                    if gas["detected"]:
                        leak_score += 0.25
                        indicators.append(f"gas_detection:{gas['level']:.1f}ppm")
                
                # If score exceeds threshold, add to candidates
                if leak_score >= self._config["confirmation_threshold"]:
                    candidates.append({
                        "location_km": location_km,
                        "confidence": leak_score,
                        "indicators": indicators,
                        "timestamp": datetime.utcnow()
                    })
        
        return candidates
    
    def _analyze_pressure_drop(self, readings: List[SensorReading]) -> Dict:
        """Analyze pressure readings for sudden drops"""
        if len(readings) < 5:
            return {"detected": False}
        
        values = [r.value for r in readings]
        baseline = np.mean(values[:3])
        recent = np.mean(values[-3:])
        drop = baseline - recent
        
        # Check absolute drop and rate
        time_span = (readings[-1].timestamp - readings[0].timestamp).total_seconds() / 60
        drop_rate = drop / max(time_span, 0.1)
        
        detected = (
            drop > self._config["pressure_drop_threshold"] or
            drop_rate > self._config["pressure_drop_rate"]
        )
        
        return {
            "detected": detected,
            "magnitude": drop,
            "rate": drop_rate
        }
    
    def _analyze_flow_deviation(self, readings: List[SensorReading]) -> Dict:
        """Analyze flow readings for deviations"""
        if len(readings) < 5:
            return {"detected": False}
        
        values = [r.value for r in readings]
        baseline = np.mean(values[:len(values)//2])
        recent = np.mean(values[len(values)//2:])
        
        deviation_percent = abs((recent - baseline) / baseline * 100) if baseline != 0 else 0
        detected = deviation_percent > self._config["flow_deviation_threshold"]
        
        return {
            "detected": detected,
            "deviation": deviation_percent
        }
    
    def _analyze_acoustic(self, readings: List[SensorReading]) -> Dict:
        """Analyze acoustic readings for leak signatures"""
        if not readings:
            return {"detected": False}
        
        max_level = max(r.value for r in readings)
        detected = max_level > self._config["acoustic_threshold"]
        
        return {
            "detected": detected,
            "level": max_level
        }
    
    def _analyze_gas(self, readings: List[SensorReading]) -> Dict:
        """Analyze gas sensor readings"""
        if not readings:
            return {"detected": False}
        
        max_level = max(r.value for r in readings)
        detected = max_level > self._config["gas_threshold"]
        
        return {
            "detected": detected,
            "level": max_level
        }
    
    async def _confirm_and_report_leak(self, candidate: Dict):
        """Confirm leak and create alert"""
        location_key = f"{candidate['location_km']:.1f}"
        
        # Check if we already have an active leak at this location
        if location_key in self._active_leaks:
            # Update existing leak
            self._active_leaks[location_key].update({
                "last_update": datetime.utcnow(),
                "confidence": max(
                    self._active_leaks[location_key]["confidence"],
                    candidate["confidence"]
                )
            })
            return
        
        # Create new leak entry
        self._active_leaks[location_key] = {
            "location_km": candidate["location_km"],
            "confidence": candidate["confidence"],
            "indicators": candidate["indicators"],
            "first_detected": candidate["timestamp"],
            "last_update": candidate["timestamp"]
        }
        
        # Determine severity based on confidence and indicators
        severity = self._determine_severity(candidate)
        
        # Create alert
        alert = Alert(
            type=AlertType.LEAK,
            severity=severity,
            title=f"Pipeline Leak Detected at KM {candidate['location_km']:.1f}",
            message=f"Leak detected with {candidate['confidence']*100:.0f}% confidence. "
                    f"Indicators: {', '.join(candidate['indicators'])}",
            source=AlertSource.AI_AGENT,
            source_id=self.agent_id,
            location_km=candidate["location_km"],
            affected_pipeline_ids=[],
            metadata={
                "confidence": candidate["confidence"],
                "indicators": candidate["indicators"],
                "detection_method": "multi_sensor_correlation"
            }
        )
        
        created_alert = await alert_service.create_alert(alert)
        
        logger.warning(
            f"LEAK DETECTED at KM {candidate['location_km']:.1f}",
            confidence=candidate["confidence"],
            indicators=candidate["indicators"]
        )
        
        self.logger.info(f"Leak alert created: {created_alert.id}")
    
    def _determine_severity(self, candidate: Dict) -> AlertSeverity:
        """Determine alert severity based on detection confidence"""
        confidence = candidate["confidence"]
        indicators = len(candidate["indicators"])
        
        if confidence > 0.9 and indicators >= 3:
            return AlertSeverity.CRITICAL
        elif confidence > 0.8 and indicators >= 2:
            return AlertSeverity.HIGH
        elif confidence > 0.7:
            return AlertSeverity.MEDIUM
        else:
            return AlertSeverity.LOW
    
    async def _update_active_leaks(self):
        """Update tracking of active leaks and clear resolved ones"""
        now = datetime.utcnow()
        resolved = []
        
        for location_key, leak_info in self._active_leaks.items():
            # If no update for 10 minutes, consider resolved
            if (now - leak_info["last_update"]).total_seconds() > 600:
                resolved.append(location_key)
        
        for key in resolved:
            del self._active_leaks[key]
            self.logger.info(f"Leak at {key}km marked as resolved")
    
    async def handle_event(self, event_type: str, event_data: Dict):
        """Handle external events"""
        if event_type == "sensor_anomaly":
            # Trigger immediate analysis when anomaly detected
            await self._process()


# Global agent instance
leak_detection_agent = LeakDetectionAgent()
