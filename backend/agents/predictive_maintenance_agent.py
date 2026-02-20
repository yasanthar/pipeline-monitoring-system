"""
Predictive Maintenance Agent
Predicts equipment failures and maintenance needs using trend analysis
"""
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from collections import defaultdict, deque
from enum import Enum
import numpy as np

from agents.base_agent import BaseAgent
from models.agent_status import AgentType, AgentInsight
from models.alert import AlertCreate, AlertType, AlertSeverity
from models.sensor import SensorType, SensorReading
from services.sensor_service import sensor_service
from services.alert_service import alert_service
from config.logging_config import get_logger

logger = get_logger(__name__)


class EquipmentHealth(str, Enum):
    EXCELLENT = "excellent"
    GOOD = "good"
    FAIR = "fair"
    POOR = "poor"
    CRITICAL = "critical"


class PredictiveMaintenanceAgent(BaseAgent):
    """
    AI Agent that predicts equipment failures by:
    - Analyzing degradation trends
    - Predicting remaining useful life
    - Scheduling optimal maintenance windows
    - Tracking equipment health scores
    """
    
    def _get_interval(self) -> float:
        """Get processing interval in seconds"""
        return 60.0  # Run every minute
    
    def __init__(self):
        super().__init__(
            agent_id="predictive_maintenance",
            name="Predictive Maintenance Agent",
            description="Forecasting remaining useful life (RUL) and maintenance needs"
        )
        
        # Equipment tracking
        self._equipment_health: Dict[str, Dict[str, Any]] = {}
        self._degradation_models: Dict[str, Dict[str, Any]] = {}
        self._maintenance_history: Dict[str, List[datetime]] = defaultdict(list)
        
        # Prediction parameters
        self._prediction_window_days = 30
        self._health_threshold_critical = 30
        self._health_threshold_poor = 50
        self._health_threshold_fair = 70
        
        # Trend analysis
        self._trend_buffer_size = 200
        self._min_data_points = 20
    
    async def _initialize(self):
        """Initialize the predictive maintenance agent"""
        logger.info("Predictive Maintenance Agent initialized")
        
        # Initialize equipment health for all sensors
        sensors = await sensor_service.get_all_sensors()
        for sensor in sensors:
            self._equipment_health[sensor.id] = {
                "health_score": 100.0,
                "last_updated": datetime.utcnow(),
                "trend": "stable",
                "predicted_failure_date": None,
                "recommended_maintenance_date": None,
                "wear_indicators": []
            }
    
    async def _process(self):
        """Process equipment data for maintenance predictions"""
        sensors = await sensor_service.get_all_sensors()
        
        for sensor in sensors:
            if sensor.status.value in ["offline", "error"]:
                continue
            
            # Get historical data for trend analysis
            readings = await sensor_service.get_recent_readings(sensor.id, minutes=120)
            
            if len(readings) < self._min_data_points:
                continue
            
            # Update health assessment
            await self._assess_equipment_health(sensor, readings)
            
            # Predict failure timeline
            await self._predict_failure(sensor, readings)
            
            # Calculate optimal maintenance window
            await self._calculate_maintenance_window(sensor)
        
        # Check for maintenance alerts
        await self._check_maintenance_alerts()
    
    async def _assess_equipment_health(self, sensor, readings: List[SensorReading]):
        """Assess the health of a piece of equipment"""
        values = [r.value for r in readings]
        
        health_factors = []
        wear_indicators = []
        
        # Factor 1: Variance stability (high variance = potential issues)
        variance = np.var(values)
        baseline_variance = self._get_baseline_variance(sensor.id, values)
        variance_ratio = variance / baseline_variance if baseline_variance > 0 else 1.0
        
        if variance_ratio > 3:
            health_factors.append(0.7)  # Reduce health
            wear_indicators.append("high_variance")
        elif variance_ratio > 2:
            health_factors.append(0.85)
            wear_indicators.append("increased_variance")
        else:
            health_factors.append(1.0)
        
        # Factor 2: Response time degradation (for pressure/flow sensors)
        if sensor.type in [SensorType.PRESSURE, SensorType.FLOW]:
            response_score = self._analyze_response_time(values)
            health_factors.append(response_score)
            if response_score < 0.8:
                wear_indicators.append("slow_response")
        
        # Factor 3: Calibration drift
        expected_range = (sensor.normal_range_min, sensor.normal_range_max)
        mean_value = np.mean(values)
        
        if expected_range[0] <= mean_value <= expected_range[1]:
            # Within range - good
            health_factors.append(1.0)
        else:
            # Drift from expected range
            drift = min(
                abs(mean_value - expected_range[0]),
                abs(mean_value - expected_range[1])
            )
            max_drift = (expected_range[1] - expected_range[0]) * 0.5
            drift_factor = max(0.5, 1.0 - (drift / max_drift))
            health_factors.append(drift_factor)
            wear_indicators.append("calibration_drift")
        
        # Factor 4: Age of equipment (simulate based on install date)
        equipment_age_days = (datetime.utcnow() - sensor.install_date).days
        age_factor = max(0.7, 1.0 - (equipment_age_days / 3650))  # 10 year scale
        health_factors.append(age_factor)
        
        if equipment_age_days > 1825:  # 5 years
            wear_indicators.append("equipment_age")
        
        # Calculate overall health score
        health_score = np.mean(health_factors) * 100
        
        # Determine trend
        old_health = self._equipment_health[sensor.id]["health_score"]
        if health_score < old_health - 5:
            trend = "degrading"
        elif health_score > old_health + 5:
            trend = "improving"
        else:
            trend = "stable"
        
        # Update equipment health
        self._equipment_health[sensor.id] = {
            "health_score": round(health_score, 1),
            "last_updated": datetime.utcnow(),
            "trend": trend,
            "wear_indicators": wear_indicators,
            "predicted_failure_date": self._equipment_health[sensor.id].get("predicted_failure_date"),
            "recommended_maintenance_date": self._equipment_health[sensor.id].get("recommended_maintenance_date")
        }
        
        # Update shared state for other agents
        self.update_shared_state(f"health_{sensor.id}", {
            "score": health_score,
            "trend": trend,
            "wear_indicators": wear_indicators
        })
    
    async def _predict_failure(self, sensor, readings: List[SensorReading]):
        """Predict potential failure date based on degradation trends"""
        values = [r.value for r in readings]
        timestamps = [(r.timestamp - readings[0].timestamp).total_seconds() / 3600 for r in readings]
        
        if len(values) < self._min_data_points:
            return
        
        # Fit linear trend
        try:
            coeffs = np.polyfit(timestamps, values, 1)
            slope = coeffs[0]  # Change per hour
            
            # Determine failure threshold based on sensor type
            if sensor.type == SensorType.PRESSURE:
                # Failure when pressure drops below minimum
                failure_threshold = sensor.min_value + 5
                current = np.mean(values[-5:])
                if slope < 0:  # Decreasing pressure
                    hours_to_failure = (current - failure_threshold) / abs(slope) if slope != 0 else float('inf')
                else:
                    hours_to_failure = float('inf')
            
            elif sensor.type == SensorType.TEMPERATURE:
                # Failure when temperature exceeds max
                failure_threshold = sensor.max_value - 10
                current = np.mean(values[-5:])
                if slope > 0:  # Increasing temperature
                    hours_to_failure = (failure_threshold - current) / slope if slope != 0 else float('inf')
                else:
                    hours_to_failure = float('inf')
            
            else:
                # For other sensors, use health score degradation
                health = self._equipment_health[sensor.id]["health_score"]
                health_degradation_rate = (100 - health) / len(readings)  # per reading
                if health_degradation_rate > 0:
                    hours_to_failure = (health - self._health_threshold_critical) / health_degradation_rate
                else:
                    hours_to_failure = float('inf')
            
            if hours_to_failure != float('inf') and hours_to_failure > 0:
                failure_date = datetime.utcnow() + timedelta(hours=hours_to_failure)
                self._equipment_health[sensor.id]["predicted_failure_date"] = failure_date
            else:
                self._equipment_health[sensor.id]["predicted_failure_date"] = None
                
        except Exception as e:
            logger.error(f"Error predicting failure for {sensor.id}: {e}")
    
    async def _calculate_maintenance_window(self, sensor):
        """Calculate optimal maintenance window"""
        health = self._equipment_health[sensor.id]
        health_score = health["health_score"]
        predicted_failure = health.get("predicted_failure_date")
        
        if health_score >= self._health_threshold_fair:
            # No immediate maintenance needed
            health["recommended_maintenance_date"] = None
            return
        
        if predicted_failure:
            # Schedule maintenance 20% before predicted failure
            time_to_failure = (predicted_failure - datetime.utcnow()).total_seconds()
            maintenance_buffer = time_to_failure * 0.2
            recommended_date = datetime.utcnow() + timedelta(seconds=time_to_failure - maintenance_buffer)
            health["recommended_maintenance_date"] = recommended_date
        else:
            # Default: schedule within 7 days if health is poor
            if health_score < self._health_threshold_poor:
                health["recommended_maintenance_date"] = datetime.utcnow() + timedelta(days=7)
    
    async def _check_maintenance_alerts(self):
        """Check if any equipment needs maintenance alerts"""
        for sensor_id, health in self._equipment_health.items():
            health_score = health["health_score"]
            
            # Check if we should generate an alert
            alert_key = f"maintenance_{sensor_id}"
            
            # Determine severity based on health score
            if health_score < self._health_threshold_critical:
                severity = AlertSeverity.CRITICAL
                title_prefix = "URGENT: Critical Equipment Condition"
            elif health_score < self._health_threshold_poor:
                severity = AlertSeverity.HIGH
                title_prefix = "Equipment Maintenance Required"
            elif health_score < self._health_threshold_fair:
                severity = AlertSeverity.MEDIUM
                title_prefix = "Equipment Maintenance Recommended"
            else:
                continue  # No alert needed
            
            sensor = await sensor_service.get_sensor_by_id(sensor_id)
            if not sensor:
                continue
            
            # Check if alert already exists (cooldown)
            if alert_key in self._active_anomalies:
                last_alert = self._active_anomalies[alert_key]
                if (datetime.utcnow() - last_alert["timestamp"]).hours < 24:
                    continue
            
            # Create alert
            description = f"{sensor.name} health score is {health_score:.1f}/100. "
            if health.get("wear_indicators"):
                description += f"Wear indicators: {', '.join(health['wear_indicators'])}. "
            if health.get("predicted_failure_date"):
                days_to_failure = (health["predicted_failure_date"] - datetime.utcnow()).days
                description += f"Predicted failure in {days_to_failure} days."
            
            await alert_service.create_alert(AlertCreate(
                type=AlertType.MAINTENANCE_REQUIRED,
                severity=severity,
                title=f"{title_prefix}: {sensor.name}",
                description=description,
                sensor_id=sensor_id,
                location=sensor.location,
                latitude=sensor.latitude,
                longitude=sensor.longitude,
                kilometer_marker=sensor.kilometer_marker,
                value=health_score,
                unit="health_score",
                metadata={
                    "health_score": health_score,
                    "trend": health["trend"],
                    "wear_indicators": health.get("wear_indicators", []),
                    "predicted_failure": health.get("predicted_failure_date").isoformat() if health.get("predicted_failure_date") else None,
                    "recommended_maintenance": health.get("recommended_maintenance_date").isoformat() if health.get("recommended_maintenance_date") else None
                }
            ))
            
            # Emit insight
            insight = AgentInsight(
                agent_type=self.agent_type,
                agent_id=self._status.id,
                insight_type="maintenance_prediction",
                severity=severity.value,
                confidence=min(0.95, 0.6 + (100 - health_score) / 100),
                title=f"{title_prefix}: {sensor.name}",
                description=description,
                affected_sensors=[sensor_id],
                recommendations=self._get_maintenance_recommendations(health, sensor)
            )
            
            await self._emit_insight(insight)
            self._status.metrics.alerts_generated += 1
            
            self._active_anomalies[alert_key] = {
                "timestamp": datetime.utcnow(),
                "severity": severity
            }
            
            logger.warning(f"Maintenance alert for {sensor.name}: health={health_score}")
    
    def _get_maintenance_recommendations(self, health: Dict, sensor) -> List[str]:
        """Generate maintenance recommendations based on health data"""
        recommendations = []
        
        if health["health_score"] < self._health_threshold_critical:
            recommendations.extend([
                "Schedule immediate maintenance",
                "Consider equipment replacement",
                "Implement continuous monitoring"
            ])
        elif health["health_score"] < self._health_threshold_poor:
            recommendations.extend([
                "Schedule maintenance within 7 days",
                "Order replacement parts if needed",
                "Inspect for visible wear"
            ])
        else:
            recommendations.extend([
                "Schedule routine maintenance",
                "Review operational parameters",
                "Plan for future replacement"
            ])
        
        # Add specific recommendations based on wear indicators
        if "calibration_drift" in health.get("wear_indicators", []):
            recommendations.append("Perform sensor calibration")
        if "high_variance" in health.get("wear_indicators", []):
            recommendations.append("Check for mechanical wear or loose connections")
        if "slow_response" in health.get("wear_indicators", []):
            recommendations.append("Inspect sensor response mechanisms")
        if "equipment_age" in health.get("wear_indicators", []):
            recommendations.append("Consider equipment lifecycle replacement planning")
        
        return recommendations
    
    def _get_baseline_variance(self, sensor_id: str, current_values: List[float]) -> float:
        """Get baseline variance for a sensor"""
        # In production, this would come from historical data
        # For simulation, use a percentage of the mean
        mean = np.mean(current_values)
        return (mean * 0.05) ** 2  # Assume 5% variation is normal
    
    def _analyze_response_time(self, values: List[float]) -> float:
        """Analyze sensor response time characteristics"""
        if len(values) < 10:
            return 1.0
        
        # Calculate rate of change
        changes = [abs(values[i] - values[i-1]) for i in range(1, len(values))]
        avg_change = np.mean(changes)
        
        # Check for sluggish response (smaller than expected changes)
        # This is a simplified metric
        expected_change = avg_change * 1.5  # Expect some variation
        
        if avg_change < expected_change * 0.3:
            return 0.7  # Sluggish response
        elif avg_change < expected_change * 0.6:
            return 0.85
        else:
            return 1.0
    
    async def _cleanup(self):
        """Cleanup resources"""
        self._equipment_health.clear()
        self._degradation_models.clear()
        self._maintenance_history.clear()
        logger.info("Predictive Maintenance Agent cleaned up")
    
    async def handle_command(self, command: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """Handle commands sent to the agent"""
        if command == "get_equipment_health":
            sensor_id = params.get("sensor_id")
            if sensor_id and sensor_id in self._equipment_health:
                return {"status": "success", "data": self._equipment_health[sensor_id]}
            return {"status": "success", "data": self._equipment_health}
        
        elif command == "reset_health":
            sensor_id = params.get("sensor_id")
            if sensor_id and sensor_id in self._equipment_health:
                self._equipment_health[sensor_id]["health_score"] = 100.0
                return {"status": "success", "message": f"Health reset for {sensor_id}"}
            return {"status": "error", "message": "Sensor not found"}
        
        elif command == "record_maintenance":
            sensor_id = params.get("sensor_id")
            if sensor_id:
                self._maintenance_history[sensor_id].append(datetime.utcnow())
                if sensor_id in self._equipment_health:
                    self._equipment_health[sensor_id]["health_score"] = 95.0
                return {"status": "success", "message": "Maintenance recorded"}
            return {"status": "error", "message": "Sensor ID required"}
        
        return {"status": "error", "message": f"Unknown command: {command}"}


# Global agent instance
predictive_maintenance_agent = PredictiveMaintenanceAgent()
