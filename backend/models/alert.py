"""
Alert and notification models
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List, Dict, Any
from enum import Enum
import uuid


class AlertSeverity(str, Enum):
    """Alert severity levels"""
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class AlertStatus(str, Enum):
    """Alert lifecycle status"""
    NEW = "new"
    ACKNOWLEDGED = "acknowledged"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    ESCALATED = "escalated"
    DISMISSED = "dismissed"


class AlertSource(str, Enum):
    """Source of the alert"""
    SENSOR = "sensor"
    AI_AGENT = "ai_agent"
    MANUAL = "manual"
    SCADA = "scada"
    EXTERNAL = "external"


class AlertType(str, Enum):
    """Types of alerts"""
    LEAK = "leak"
    LEAK_DETECTED = "leak_detected"
    PRESSURE_ANOMALY = "pressure_anomaly"
    FLOW_ANOMALY = "flow_anomaly"
    TEMPERATURE_ANOMALY = "temperature_anomaly"
    GAS_DETECTION = "gas_detection"
    EQUIPMENT_FAILURE = "equipment_failure"
    MAINTENANCE_REQUIRED = "maintenance_required"
    PIPELINE_INTEGRITY = "pipeline_integrity"
    SENSOR_OFFLINE = "sensor_offline"
    COMMUNICATION_ERROR = "communication_error"
    OPERATOR_ALERT = "operator_alert"


class Alert(BaseModel):
    """Alert model representing a detected issue"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: AlertType
    severity: AlertSeverity
    status: AlertStatus = AlertStatus.NEW
    title: str
    description: str
    sensor_id: Optional[str] = None
    pipeline_segment_id: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    kilometer_marker: Optional[float] = None
    
    # Timestamps
    created_at: datetime = Field(default_factory=datetime.utcnow)
    acknowledged_at: Optional[datetime] = None
    acknowledged_by: Optional[str] = None
    resolved_at: Optional[datetime] = None
    escalated_at: Optional[datetime] = None
    
    # Alert data
    value: Optional[float] = None
    threshold: Optional[float] = None
    unit: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)
    
    # Escalation tracking
    escalation_count: int = 0
    auto_escalate_at: Optional[datetime] = None
    
    # Resolution
    resolution_notes: Optional[str] = None
    resolved_by: Optional[str] = None
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class AlertCreate(BaseModel):
    """Model for creating a new alert"""
    type: AlertType
    severity: AlertSeverity
    title: str
    description: str
    sensor_id: Optional[str] = None
    pipeline_segment_id: Optional[str] = None
    location: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    kilometer_marker: Optional[float] = None
    value: Optional[float] = None
    threshold: Optional[float] = None
    unit: Optional[str] = None
    metadata: Dict[str, Any] = Field(default_factory=dict)


class OperatorAlertCreate(BaseModel):
    """Model for creating an operator-initiated alert"""
    sensor_id: str
    severity: AlertSeverity
    title: str
    description: str
    location: Optional[str] = None


class AlertAcknowledge(BaseModel):
    """Model for acknowledging an alert"""
    acknowledged_by: str
    notes: Optional[str] = None


class AlertResolve(BaseModel):
    """Model for resolving an alert"""
    resolved_by: str
    notes: str


class AlertSummary(BaseModel):
    """Alert summary statistics"""
    total_count: int
    new_count: int
    acknowledged_count: int
    in_progress_count: int
    resolved_count: int
    escalated_count: int
    by_severity: Dict[AlertSeverity, int]
    by_type: Dict[AlertType, int]


class AlertHistoryEntry(BaseModel):
    """Alert state change history entry"""
    alert_id: str
    timestamp: datetime
    from_status: AlertStatus
    to_status: AlertStatus
    changed_by: Optional[str] = None
    notes: Optional[str] = None
