"""
Digital Twin Agent
Maintains a real-time simulation model of the pipeline for predictive analysis
"""
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Tuple
from collections import defaultdict, deque
import numpy as np

from agents.base_agent import BaseAgent
from models.agent_status import AgentType, AgentInsight
from models.pipeline import Pipeline, PipelineSegment, SegmentStatus, PipelineFlowData
from models.sensor import Sensor, SensorType, SensorReading
from services.sensor_service import sensor_service
from config.logging_config import get_logger

logger = get_logger(__name__)


class DigitalTwinAgent(BaseAgent):
    """
    AI Agent that maintains a digital twin of the pipeline:
    - Simulates fluid dynamics
    - Predicts pressure/flow changes
    - Validates sensor readings against model
    - Optimizes operations
    - "What-if" scenario analysis
    """
    
    def _get_interval(self) -> float:
        """Get processing interval in seconds"""
        return 5.0  # Update digital twin every 5 seconds
    
    def __init__(self):
        super().__init__(
            agent_id="digital_twin",
            name="Digital Twin Agent",
            description="Real-time pipeline simulation and scenario modeling"
        )
        
        # Digital twin state
        self._pipeline_model: Optional[Pipeline] = None
        self._segment_states: Dict[str, Dict[str, Any]] = {}
        self._flow_simulation: Dict[str, Any] = {}
        
        # Simulation parameters
        self._simulation_time_step = 1.0  # seconds
        self._fluid_density = 850.0  # kg/m³ for crude oil
        self._fluid_viscosity = 0.5  # Pa·s
        self._pipe_roughness = 0.00005  # meters
        
        # Historical state for validation
        self._state_history: deque = deque(maxlen=1000)
        
        # What-if scenarios
        self._scenarios: Dict[str, Dict[str, Any]] = {}
    
    async def _initialize(self):
        """Initialize the digital twin model"""
        logger.info("Digital Twin Agent initializing...")
        
        # Create pipeline model
        await self._build_pipeline_model()
        
        # Initialize flow simulation
        await self._initialize_flow_simulation()
        
        logger.info("Digital Twin Agent initialized with pipeline model")
    
    async def _build_pipeline_model(self):
        """Build the pipeline geometry and segments"""
        from config.settings import settings
        
        # Create pipeline
        self._pipeline_model = Pipeline(
            name="Main Pipeline",
            description="500km crude oil pipeline",
            total_length_km=settings.PIPELINE_TOTAL_LENGTH_KM,
            diameter_mm=settings.PIPELINE_DIAMETER_MM,
            start_date=datetime(2020, 1, 1),
            fluid_type="crude_oil"
        )
        
        # Create segments
        segment_length = settings.PIPELINE_TOTAL_LENGTH_KM / settings.PIPELINE_SEGMENTS
        
        for i in range(settings.PIPELINE_SEGMENTS):
            start_km = i * segment_length
            end_km = (i + 1) * segment_length
            
            segment = PipelineSegment(
                name=f"Segment {i+1:02d}",
                start_kilometer=start_km,
                end_kilometer=end_km,
                length_km=segment_length,
                diameter_mm=settings.PIPELINE_DIAMETER_MM,
                installation_date=datetime(2020, 1, 15),
                start_latitude=45.5 + (start_km * 0.001),
                start_longitude=-75.7 + (start_km * 0.0005),
                end_latitude=45.5 + (end_km * 0.001),
                end_longitude=-75.7 + (end_km * 0.0005),
                max_operating_pressure_bar=settings.PIPELINE_MAX_PRESSURE_BAR,
                current_pressure_bar=75.0,
                flow_rate_m3s=5.0,
                temperature_celsius=35.0
            )
            
            self._pipeline_model.segments.append(segment)
            
            # Initialize segment state
            self._segment_states[segment.id] = {
                "pressure_in": 75.0,
                "pressure_out": 73.0,
                "flow_rate": 5.0,
                "temperature": 35.0,
                "efficiency": 1.0,
                "friction_factor": 0.02,
                "last_updated": datetime.utcnow()
            }
    
    async def _initialize_flow_simulation(self):
        """Initialize fluid flow simulation"""
        self._flow_simulation = {
            "inlet_pressure": 80.0,  # bar
            "outlet_pressure": 70.0,  # bar
            "average_flow_rate": 5.0,  # m³/s
            "average_velocity": 7.6,  # m/s
            "reynolds_number": 100000,  # turbulent flow
            "friction_factor": 0.02,
            "pump_stations": [
                {"km": 0, "pressure_boost": 10},
                {"km": 250, "pressure_boost": 10},
                {"km": 500, "pressure_boost": 0}
            ]
        }
    
    async def _process(self):
        """Update digital twin with real sensor data and run simulation"""
        # Update model with real sensor readings
        await self._update_from_sensors()
        
        # Run flow simulation
        await self._run_flow_simulation()
        
        # Validate sensor readings against model
        await self._validate_readings()
        
        # Predict future states
        await self._predict_future_state()
        
        # Store state history
        await self._store_state()
    
    async def _update_from_sensors(self):
        """Update digital twin with actual sensor readings"""
        sensors = await sensor_service.get_all_sensors()
        
        for sensor in sensors:
            if not sensor.last_reading:
                continue
            
            reading = sensor.last_reading
            
            # Find which segment this sensor belongs to
            for segment in self._pipeline_model.segments:
                if segment.start_kilometer <= sensor.kilometer_marker <= segment.end_kilometer:
                    # Update segment based on sensor type
                    if sensor.type == SensorType.PRESSURE:
                        # Update pressure at this point
                        self._segment_states[segment.id]["pressure_in"] = reading.value
                    elif sensor.type == SensorType.FLOW:
                        self._segment_states[segment.id]["flow_rate"] = reading.value
                    elif sensor.type == SensorType.TEMPERATURE:
                        self._segment_states[segment.id]["temperature"] = reading.value
                    
                    # Add sensor to segment
                    if sensor.id not in segment.sensor_ids:
                        segment.sensor_ids.append(sensor.id)
                    
                    self._segment_states[segment.id]["last_updated"] = datetime.utcnow()
                    break
    
    async def _run_flow_simulation(self):
        """Run fluid flow simulation through pipeline"""
        if not self._pipeline_model:
            return
        
        # Simple hydraulic simulation using Darcy-Weisbach equation
        for i, segment in enumerate(self._pipeline_model.segments):
            state = self._segment_states[segment.id]
            
            # Calculate pressure drop
            length_m = segment.length_km * 1000
            diameter_m = segment.diameter_mm / 1000
            velocity = state["flow_rate"] / (np.pi * (diameter_m/2)**2)
            
            # Reynolds number
            re = (self._fluid_density * velocity * diameter_m) / self._fluid_viscosity
            
            # Friction factor (Colebrook approximation)
            if re > 4000:  # Turbulent
                f = 0.25 / (np.log10(self._pipe_roughness/(3.7*diameter_m) + 5.74/re**0.9))**2
            else:  # Laminar
                f = 64 / re
            
            state["friction_factor"] = f
            
            # Pressure drop (Darcy-Weisbach)
            pressure_drop_pa = f * (length_m/diameter_m) * (self._fluid_density * velocity**2) / 2
            pressure_drop_bar = pressure_drop_pa / 100000
            
            state["pressure_out"] = state["pressure_in"] - pressure_drop_bar
            
            # Update segment display values
            segment.current_pressure_bar = state["pressure_in"]
            segment.flow_rate_m3s = state["flow_rate"]
            segment.temperature_celsius = state["temperature"]
            
            # Propagate pressure to next segment
            if i < len(self._pipeline_model.segments) - 1:
                next_segment_id = self._pipeline_model.segments[i + 1].id
                self._segment_states[next_segment_id]["pressure_in"] = state["pressure_out"]
    
    async def _validate_readings(self):
        """Validate sensor readings against digital twin predictions"""
        # Get recent readings
        sensors = await sensor_service.get_all_sensors()
        
        for sensor in sensors:
            if not sensor.last_reading:
                continue
            
            # Find predicted value from model
            for segment in self._pipeline_model.segments:
                if segment.start_kilometer <= sensor.kilometer_marker <= segment.end_kilometer:
                    state = self._segment_states[segment.id]
                    
                    predicted = None
                    if sensor.type == SensorType.PRESSURE:
                        predicted = state["pressure_in"]
                    elif sensor.type == SensorType.FLOW:
                        predicted = state["flow_rate"]
                    elif sensor.type == SensorType.TEMPERATURE:
                        predicted = state["temperature"]
                    
                    if predicted:
                        actual = sensor.last_reading.value
                        deviation = abs(actual - predicted)
                        deviation_pct = (deviation / predicted) * 100 if predicted != 0 else 0
                        
                        # If significant deviation, log it
                        if deviation_pct > 10:
                            logger.warning(
                                f"Sensor {sensor.name} deviation from model: {deviation_pct:.1f}%",
                                sensor_id=sensor.id,
                                actual=actual,
                                predicted=predicted
                            )
                    break
    
    async def _predict_future_state(self, horizon_minutes: int = 30):
        """Predict future pipeline state"""
        predictions = []
        
        for segment in self._pipeline_model.segments:
            state = self._segment_states[segment.id]
            
            # Simple trend extrapolation
            # In production, this would use ML models
            pressure_trend = -0.1  # Slight pressure drop over time
            
            future_pressure = state["pressure_in"] + (pressure_trend * horizon_minutes / 60)
            
            predictions.append({
                "segment_id": segment.id,
                "predicted_pressure": future_pressure,
                "predicted_flow": state["flow_rate"],
                "predicted_temperature": state["temperature"],
                "horizon_minutes": horizon_minutes
            })
        
        # Update shared state with predictions
        self.update_shared_state("future_predictions", predictions)
    
    async def _store_state(self):
        """Store current state in history"""
        state_snapshot = {
            "timestamp": datetime.utcnow(),
            "segments": [
                {
                    "id": seg.id,
                    **self._segment_states[seg.id]
                }
                for seg in self._pipeline_model.segments
            ],
            "flow_simulation": self._flow_simulation.copy()
        }
        
        self._state_history.append(state_snapshot)
    
    async def run_what_if_scenario(
        self,
        scenario_name: str,
        changes: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Run a what-if scenario"""
        # Store original state
        original_state = {
            "segments": self._segment_states.copy(),
            "flow": self._flow_simulation.copy()
        }
        
        # Apply changes
        if "inlet_pressure" in changes:
            self._flow_simulation["inlet_pressure"] = changes["inlet_pressure"]
        
        if "flow_rate" in changes:
            for state in self._segment_states.values():
                state["flow_rate"] = changes["flow_rate"]
        
        # Run simulation with new parameters
        await self._run_flow_simulation()
        
        # Collect results
        results = {
            "scenario_name": scenario_name,
            "changes": changes,
            "outcomes": {
                segment.id: {
                    "pressure_in": state["pressure_in"],
                    "pressure_out": state["pressure_out"],
                    "flow_rate": state["flow_rate"]
                }
                for segment, state in zip(
                    self._pipeline_model.segments, 
                    self._segment_states.values()
                )
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        # Store scenario
        self._scenarios[scenario_name] = results
        
        # Restore original state
        self._segment_states = original_state["segments"]
        self._flow_simulation = original_state["flow"]
        
        return results
    
    async def get_optimization_recommendations(self) -> List[Dict[str, Any]]:
        """Generate operational optimization recommendations"""
        recommendations = []
        
        # Analyze for efficiency improvements
        for segment in self._pipeline_model.segments:
            state = self._segment_states[segment.id]
            
            # Check pressure drop efficiency
            pressure_drop = state["pressure_in"] - state["pressure_out"]
            if pressure_drop > 10:  # High pressure drop
                recommendations.append({
                    "type": "efficiency",
                    "priority": "medium",
                    "segment_id": segment.id,
                    "description": f"High pressure drop in {segment.name}",
                    "suggestion": "Consider flow reduction or pump optimization",
                    "potential_savings": f"{pressure_drop * 0.05:.1f} bar"
                })
            
            # Check flow consistency
            if state["flow_rate"] < 2.0:
                recommendations.append({
                    "type": "flow",
                    "priority": "low",
                    "segment_id": segment.id,
                    "description": f"Low flow rate in {segment.name}",
                    "suggestion": "Review operational schedule",
                    "potential_savings": "N/A"
                })
        
        return recommendations
    
    def get_current_state(self) -> Dict[str, Any]:
        """Get current digital twin state"""
        if not self._pipeline_model:
            return {}
        
        return {
            "pipeline": self._pipeline_model.model_dump(),
            "segments": {
                seg.id: {
                    "name": seg.name,
                    **self._segment_states[seg.id]
                }
                for seg in self._pipeline_model.segments
            },
            "flow_simulation": self._flow_simulation,
            "last_updated": datetime.utcnow().isoformat()
        }
    
    async def handle_command(self, command: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """Handle commands sent to the agent"""
        if command == "get_state":
            return {"status": "success", "data": self.get_current_state()}
        
        elif command == "what_if":
            scenario_name = params.get("name", "unnamed")
            changes = params.get("changes", {})
            results = await self.run_what_if_scenario(scenario_name, changes)
            return {"status": "success", "data": results}
        
        elif command == "optimize":
            recommendations = await self.get_optimization_recommendations()
            return {"status": "success", "data": recommendations}
        
        elif command == "get_scenarios":
            return {"status": "success", "data": self._scenarios}
        
        elif command == "clear_scenarios":
            self._scenarios.clear()
            return {"status": "success", "message": "Scenarios cleared"}
        
        return {"status": "error", "message": f"Unknown command: {command}"}
    
    async def _cleanup(self):
        """Cleanup resources"""
        self._pipeline_model = None
        self._segment_states.clear()
        self._state_history.clear()
        self._scenarios.clear()
        logger.info("Digital Twin Agent cleaned up")


# Global agent instance
digital_twin_agent = DigitalTwinAgent()
