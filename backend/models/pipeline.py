"""
Pipeline segment models
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List, Dict, Any
from enum import Enum
import uuid


class PipelineStatus(str, Enum):
    """Overall pipeline operational status"""
    OPERATIONAL = "operational"
    DEGRADED = "degraded"
    MAINTENANCE = "maintenance"
    EMERGENCY = "emergency"
    SHUTDOWN = "shutdown"


class SegmentStatus(str, Enum):
    """Individual segment status"""
    HEALTHY = "healthy"
    WARNING = "warning"
    CRITICAL = "critical"
    OFFLINE = "offline"
    MAINTENANCE = "maintenance"


class PipelineSegment(BaseModel):
    """A segment of the pipeline"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    start_kilometer: float
    end_kilometer: float
    length_km: float
    status: SegmentStatus = SegmentStatus.HEALTHY
    diameter_mm: float
    material: str = "Steel X65"
    installation_date: datetime
    last_inspection_date: Optional[datetime] = None
    next_inspection_date: Optional[datetime] = None
    
    # Geographic coordinates
    start_latitude: float
    start_longitude: float
    end_latitude: float
    end_longitude: float
    
    # Operational parameters
    max_operating_pressure_bar: float
    current_pressure_bar: Optional[float] = None
    flow_rate_m3s: Optional[float] = None
    temperature_celsius: Optional[float] = None
    
    # Health metrics
    health_score: float = 100.0  # 0-100
    corrosion_level: float = 0.0  # 0-100
    structural_integrity: float = 100.0  # 0-100
    
    # Sensor assignments
    sensor_ids: List[str] = Field(default_factory=list)
    
    # Metadata
    metadata: Dict[str, Any] = Field(default_factory=dict)
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class Pipeline(BaseModel):
    """Complete pipeline model"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    total_length_km: float
    diameter_mm: float
    status: PipelineStatus = PipelineStatus.OPERATIONAL
    segments: List[PipelineSegment] = Field(default_factory=list)
    
    # Operational windows
    start_date: datetime
    expected_end_date: Optional[datetime] = None
    
    # Current operational status
    overall_health_score: float = 100.0
    last_updated: datetime = Field(default_factory=datetime.utcnow)
    
    # Flow characteristics
    fluid_type: str = "crude_oil"  # crude_oil, natural_gas, refined_products
    flow_direction: str = "unidirectional"
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class PipelineHealthMetrics(BaseModel):
    """Pipeline health assessment metrics"""
    overall_score: float  # 0-100
    pressure_status: str
    flow_status: str
    temperature_status: str
    structural_integrity: float
    sensor_coverage_percent: float
    active_alerts_count: int
    critical_alerts_count: int
    segments_healthy: int
    segments_warning: int
    segments_critical: int
    last_assessment: datetime
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class PipelineCreate(BaseModel):
    """Model for creating a new pipeline"""
    name: str
    description: str
    total_length_km: float
    diameter_mm: float
    start_date: datetime
    fluid_type: str = "crude_oil"
    num_segments: int = 10


class PipelineFlowData(BaseModel):
    """Real-time flow data for a pipeline"""
    pipeline_id: str
    timestamp: datetime
    inlet_pressure_bar: float
    outlet_pressure_bar: float
    pressure_drop_bar: float
    flow_rate_m3s: float
    temperature_celsius: float
    density_kg_m3: Optional[float] = None
    viscosity_cp: Optional[float] = None
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }
