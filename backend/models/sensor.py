"""
Sensor data models
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Dict, Any
from enum import Enum
import uuid


class SensorType(str, Enum):
    """Types of sensors in the pipeline system"""
    PRESSURE = "pressure"
    FLOW = "flow"
    TEMPERATURE = "temperature"
    ACOUSTIC = "acoustic"
    GAS = "gas"


class SensorStatus(str, Enum):
    """Sensor operational status"""
    ONLINE = "online"
    OFFLINE = "offline"
    MAINTENANCE = "maintenance"
    ERROR = "error"
    CALIBRATING = "calibrating"


class SensorReading(BaseModel):
    """Individual sensor reading"""
    sensor_id: str
    timestamp: datetime
    value: float
    unit: str
    status: SensorStatus
    latitude: float
    longitude: float
    metadata: Dict[str, Any] = Field(default_factory=dict)
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class Sensor(BaseModel):
    """Sensor configuration and metadata"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    type: SensorType
    location: str
    latitude: float
    longitude: float
    kilometer_marker: float  # Position along pipeline in km
    status: SensorStatus = SensorStatus.ONLINE
    unit: str
    min_value: float
    max_value: float
    normal_range_min: float
    normal_range_max: float
    calibration_date: Optional[datetime] = None
    last_reading: Optional[SensorReading] = None
    firmware_version: str = "1.0.0"
    install_date: datetime = Field(default_factory=datetime.utcnow)
    
    # Alert thresholds
    warning_threshold: Optional[float] = None
    critical_threshold: Optional[float] = None
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class SensorCreate(BaseModel):
    """Model for creating a new sensor"""
    name: str
    type: SensorType
    location: str
    latitude: float
    longitude: float
    kilometer_marker: float
    unit: str
    min_value: float
    max_value: float
    normal_range_min: float
    normal_range_max: float
    warning_threshold: Optional[float] = None
    critical_threshold: Optional[float] = None


class SensorUpdate(BaseModel):
    """Model for updating sensor configuration"""
    name: Optional[str] = None
    status: Optional[SensorStatus] = None
    normal_range_min: Optional[float] = None
    normal_range_max: Optional[float] = None
    warning_threshold: Optional[float] = None
    critical_threshold: Optional[float] = None
    calibration_date: Optional[datetime] = None


class SensorSummary(BaseModel):
    """Summary statistics for a sensor"""
    sensor_id: str
    type: SensorType
    current_value: float
    average_24h: float
    min_24h: float
    max_24h: float
    status: SensorStatus
    anomaly_count_24h: int = 0
