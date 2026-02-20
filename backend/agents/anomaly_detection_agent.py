"""
Anomaly Detection Agent
Statistical analysis to identify operational anomalies
"""
import asyncio
import numpy as np
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from collections import deque
from enum import Enum

from agents.base_agent import BaseAgent
from models.sensor import SensorType, SensorReading
from models.alert import Alert, AlertType, AlertSeverity, AlertSource
from services.sensor_service import sensor_service
from services.alert_service import alert_service
from config.logging_config import get_logger

logger = get_logger(__name__)


class AnomalyType(str, Enum):
    """Types of operational anomalies"""
    STATISTICAL_OUTLIER = "statistical_outlier"
    TREND_DEVIATION = "trend_deviation"
    PATTERN_BREAK = "pattern_break"
    SEASONAL_ANOMALY = "seasonal_anomaly"
    MULTIVARIATE_ANOMALY = "multivariate_anomaly"


class AnomalyDetectionAgent(BaseAgent):
    """
    AI Agent for detecting operational anomalies
    
    Uses statistical methods and pattern recognition to identify
    unusual behavior in sensor data that may indicate equipment
    issues or operational problems.
    """
    
    def __init__(self):
        super().__init__(
            agent_id="anomaly_detection",
            name="Anomaly Detection Agent",
            description="Statistical analysis to identify operational anomalies"
        )
        
        # Detection configuration
        self._config = {
            "z_score_threshold": 3.0,        # Standard deviations
            "mad_threshold": 3.5,            # Median absolute deviation
            "min_baseline_readings": 50,     # Minimum for baseline
            "trend_window_minutes": 30,      # Trend analysis window
            "pattern_memory_hours": 24,      # Pattern learning window
            "correlation_threshold": 0.8     # Multi-sensor correlation
        }
        
        # Historical data for baseline
        self._sensor_baselines: Dict[str, Dict[str, Any]] = {}
        self._baseline_lock = asyncio.Lock()
        
        # Recent anomalies (to avoid duplicates)
        self._recent_anomalies: deque = deque(maxlen=100)
    
    def _get_interval(self) -> float:
        return 10.0  # Run every 10 seconds
    
    async def _process(self):
        """Main anomaly detection logic"""
        try:
            # Update baselines with recent data
            await self._update_baselines()
            
            # Detect anomalies for each sensor
            sensors = await sensor_service.get_all_sensors()
            
            for sensor in sensors:
                anomalies = await self._detect_sensor_anomalies(sensor)
                
                for anomaly in anomalies:
                    await self._report_anomaly(anomaly)
            
            # Check for multivariate anomalies (across sensor types)
            multivariate_anomalies = await self._detect_multivariate_anomalies()
            
            for anomaly in multivariate_anomalies:
                await self._report_anomaly(anomaly)
            
        except Exception as e:
            logger.error(f"Error in anomaly detection: {e}")
            raise
    
    async def _update_baselines(self):
        """Update statistical baselines for each sensor"""
        sensors = await sensor_service.get_all_sensors()
        
        async with self._baseline_lock:
            for sensor in sensors:
                if sensor.id not in self._sensor_baselines:
                    self._sensor_baselines[sensor.id] = {
                        "values": deque(maxlen=1000),
                        "timestamps": deque(maxlen=1000),
                        "mean": None,
                        "std": None,
                        "median": None,
                        "mad": None,
                        "last_update": None
                    }
                
                baseline = self._sensor_baselines[sensor.id]
                
                # Get recent readings since last update
                since = baseline["last_update"] or datetime.utcnow() - timedelta(hours=1)
                readings = await sensor_service.get_readings_since(sensor.id, since)
                
                for reading in readings:
                    baseline["values"].append(reading.value)
                    baseline["timestamps"].append(reading.timestamp)
                
                # Recalculate statistics if we have enough data
                if len(baseline["values"]) >= self._config["min_baseline_readings"]:
                    values_array = np.array(baseline["values"])
                    baseline["mean"] = float(np.mean(values_array))
                    baseline["std"] = float(np.std(values_array))
                    baseline["median"] = float(np.median(values_array))
                    baseline["mad"] = float(np.median(np.abs(values_array - baseline["median"])))
                
                baseline["last_update"] = datetime.utcnow()
    
    async def _detect_sensor_anomalies(self, sensor) -> List[Dict]:
        """Detect anomalies for a single sensor"""
        anomalies = []
        
        async with self._baseline_lock:
            baseline = self._sensor_baselines.get(sensor.id)
            
            if not baseline or baseline["mean"] is None:
                return anomalies
            
            # Get recent readings
            recent_readings = await sensor_service.get_recent_readings(sensor.id, limit=20)
            
            if len(recent_readings) < 5:
                return anomalies
            
            values = np.array([r.value for r in recent_readings])
            
            # Statistical outlier detection (Z-score)
            if baseline["std"] > 0:
                z_scores = np.abs((values - baseline["mean"]) / baseline["std"])
                outlier_indices = np.where(z_scores > self._config["z_score_threshold"])[0]
                
                if len(outlier_indices) > 0:
                    for idx in outlier_indices:
                        anomaly = self._create_anomaly_record(
                            sensor,
                            recent_readings[idx],
                            AnomalyType.STATISTICAL_OUTLIER,
                            f"Z-score: {z_scores[idx]:.2f}",
                            z_scores[idx] / self._config["z_score_threshold"]
                        )
                        if not self._is_duplicate(anomaly):
                            anomalies.append(anomaly)
            
            # Median Absolute Deviation (MAD) detection
            if baseline["mad"] and baseline["mad"] > 0:
                mad_scores = np.abs(values - baseline["median"]) / baseline["mad"]
                mad_indices = np.where(mad_scores > self._config["mad_threshold"])[0]
                
                for idx in mad_indices:
                    # Don't duplicate Z-score outliers
                    if idx not in outlier_indices:
                        anomaly = self._create_anomaly_record(
                            sensor,
                            recent_readings[idx],
                            AnomalyType.STATISTICAL_OUTLIER,
                            f"MAD score: {mad_scores[idx]:.2f}",
                            mad_scores[idx] / self._config["mad_threshold"]
                        )
                        if not self._is_duplicate(anomaly):
                            anomalies.append(anomaly)
            
            # Trend deviation detection
            trend_anomaly = self._detect_trend_deviation(
                sensor, recent_readings, baseline
            )
            if trend_anomaly and not self._is_duplicate(trend_anomaly):
                anomalies.append(trend_anomaly)
        
        return anomalies
    
    def _detect_trend_deviation(
        self,
        sensor,
        readings: List[SensorReading],
        baseline: Dict
    ) -> Optional[Dict]:
        """Detect deviation from expected trends"""
        if len(readings) < 10:
            return None
        
        # Calculate current trend
        values = [r.value for r in readings]
        times = [(r.timestamp - readings[0].timestamp).total_seconds() / 60 
                 for r in readings]
        
        # Simple linear regression
        if len(times) < 2:
            return None
        
        slope = np.polyfit(times, values, 1)[0]
        
        # Check for concerning trends based on sensor type
        concerning = False
        description = ""
        
        if sensor.type == SensorType.PRESSURE:
            # Rapid pressure drop
            if slope < -1.0:  # bar per minute
                concerning = True
                description = f"Rapid pressure decline: {slope:.2f} bar/min"
        
        elif sensor.type == SensorType.TEMPERATURE:
            # Temperature spike
            if slope > 5.0:  # degrees per minute
                concerning = True
                description = f"Rapid temperature rise: {slope:.2f} °C/min"
            # Or rapid drop
            elif slope < -5.0:
                concerning = True
                description = f"Rapid temperature drop: {slope:.2f} °C/min"
        
        elif sensor.type == SensorType.FLOW:
            # Significant flow change
            baseline_flow = baseline.get("mean", 0)
            if baseline_flow > 0:
                change_percent = abs(slope) / baseline_flow * 100
                if change_percent > 10:  # 10% change per minute
                    concerning = True
                    description = f"Significant flow change: {change_percent:.1f}%/min"
        
        if concerning:
            return self._create_anomaly_record(
                sensor,
                readings[-1],
                AnomalyType.TREND_DEVIATION,
                description,
                0.75
            )
        
        return None
    
    async def _detect_multivariate_anomalies(self) -> List[Dict]:
        """Detect anomalies involving multiple sensors"""
        anomalies = []
        
        # Get recent readings from all pressure and flow sensors
        pressure_sensors = await sensor_service.get_sensors_by_type(SensorType.PRESSURE)
        flow_sensors = await sensor_service.get_sensors_by_type(SensorType.FLOW)
        
        # Look for pressure drop without corresponding flow change
        for p_sensor in pressure_sensors:
            p_readings = await sensor_service.get_recent_readings(p_sensor.id, limit=10)
            
            if len(p_readings) < 5:
                continue
            
            p_values = [r.value for r in p_readings]
            p_trend = np.polyfit(range(len(p_values)), p_values, 1)[0]
            
            # If pressure is dropping
            if p_trend < -0.5:
                # Find nearby flow sensors
                nearby_flow = [
                    s for s in flow_sensors
                    if abs(s.kilometer_marker - p_sensor.kilometer_marker) < 5
                ]
                
                flow_dropping = False
                for f_sensor in nearby_flow:
                    f_readings = await sensor_service.get_recent_readings(f_sensor.id, limit=10)
                    if len(f_readings) >= 5:
                        f_values = [r.value for r in f_readings]
                        f_trend = np.polyfit(range(len(f_values)), f_values, 1)[0]
                        if f_trend < -0.1:
                            flow_dropping = True
                            break
                
                # If pressure drops but flow doesn't, this is anomalous
                if not flow_dropping:
                    anomaly = {
                        "type": AnomalyType.MULTIVARIATE_ANOMALY,
                        "title": "Pressure-Flow Mismatch Detected",
                        "message": f"Pressure dropping at KM {p_sensor.kilometer_marker} without flow change",
                        "location_km": p_sensor.kilometer_marker,
                        "severity": AlertSeverity.HIGH,
                        "confidence": 0.8,
                        "sensor_id": p_sensor.id,
                        "metadata": {
                            "pressure_sensor": p_sensor.id,
                            "pressure_trend": p_trend,
                            "affected_sensors": [s.id for s in nearby_flow]
                        }
                    }
                    
                    if not self._is_duplicate(anomaly):
                        anomalies.append(anomaly)
        
        return anomalies
    
    def _create_anomaly_record(
        self,
        sensor,
        reading: SensorReading,
        anomaly_type: AnomalyType,
        description: str,
        confidence: float
    ) -> Dict:
        """Create an anomaly record"""
        return {
            "type": anomaly_type,
            "title": f"{sensor.type.value.title()} Anomaly Detected",
            "message": f"Anomaly on {sensor.name} at KM {sensor.kilometer_marker}: {description}",
            "location_km": sensor.kilometer_marker,
            "severity": self._determine_severity(anomaly_type, confidence),
            "confidence": confidence,
            "sensor_id": sensor.id,
            "reading": reading,
            "metadata": {
                "sensor_type": sensor.type.value,
                "value": reading.value,
                "unit": reading.unit,
                "description": description
            }
        }
    
    def _determine_severity(self, anomaly_type: AnomalyType, confidence: float) -> AlertSeverity:
        """Determine severity based on anomaly type and confidence"""
        if confidence > 0.9:
            return AlertSeverity.HIGH
        elif confidence > 0.7:
            return AlertSeverity.MEDIUM
        else:
            return AlertSeverity.LOW
    
    def _is_duplicate(self, anomaly: Dict) -> bool:
        """Check if this anomaly is a duplicate of a recent one"""
        anomaly_key = f"{anomaly.get('sensor_id')}:{anomaly.get('type')}:{anomaly.get('location_km'):.1f}"
        
        now = datetime.utcnow()
        for recent in self._recent_anomalies:
            if recent["key"] == anomaly_key:
                if (now - recent["timestamp"]).total_seconds() < 300:  # 5 minute cooldown
                    return True
        
        self._recent_anomalies.append({
            "key": anomaly_key,
            "timestamp": now
        })
        return False
    
    async def _report_anomaly(self, anomaly: Dict):
        """Create an alert for the detected anomaly"""
        alert = Alert(
            type=AlertType.OPERATIONAL_ANOMALY,
            severity=anomaly["severity"],
            title=anomaly["title"],
            message=anomaly["message"],
            source=AlertSource.AI_AGENT,
            source_id=self.agent_id,
            location_km=anomaly["location_km"],
            metadata=anomaly["metadata"]
        )
        
        created_alert = await alert_service.create_alert(alert)
        
        logger.info(
            f"Anomaly detected: {anomaly['type']}",
            sensor_id=anomaly.get("sensor_id"),
            location_km=anomaly["location_km"],
            confidence=anomaly["confidence"]
        )
        
        self.logger.info(f"Anomaly alert created: {created_alert.id}")


# Global agent instance
anomaly_detection_agent = AnomalyDetectionAgent()
