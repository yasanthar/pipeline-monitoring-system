"""
AI Agent status and configuration models
"""
from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Dict, Any, List
from enum import Enum
import uuid


class AgentType(str, Enum):
    """Types of AI agents in the system"""
    LEAK_DETECTION = "leak_detection"
    ANOMALY_DETECTION = "anomaly_detection"
    PREDICTIVE_MAINTENANCE = "predictive_maintenance"
    RESPONSE_COORDINATION = "response_coordination"
    DIGITAL_TWIN = "digital_twin"


class AgentStatus(str, Enum):
    """Agent runtime status"""
    IDLE = "idle"
    RUNNING = "running"
    PROCESSING = "processing"
    ERROR = "error"
    STOPPED = "stopped"
    INITIALIZING = "initializing"


class AgentHealth(str, Enum):
    """Agent health status"""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"


class AgentConfig(BaseModel):
    """Agent configuration settings"""
    enabled: bool = True
    processing_interval_seconds: float = 2.0
    confidence_threshold: float = 0.75
    batch_size: int = 100
    max_processing_time_ms: int = 5000
    alert_on_detection: bool = True
    custom_settings: Dict[str, Any] = Field(default_factory=dict)


class AgentMetrics(BaseModel):
    """Agent performance metrics"""
    items_processed: int = 0
    detections_made: int = 0
    alerts_generated: int = 0
    errors_encountered: int = 0
    avg_processing_time_ms: float = 0.0
    last_processing_time_ms: float = 0.0
    uptime_seconds: float = 0.0
    cpu_usage_percent: Optional[float] = None
    memory_usage_mb: Optional[float] = None


class AgentStatusModel(BaseModel):
    """Complete agent status model"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    agent_type: AgentType
    name: str
    version: str = "1.0.0"
    
    # Runtime status
    status: AgentStatus = AgentStatus.INITIALIZING
    health: AgentHealth = AgentHealth.UNKNOWN
    
    # Configuration
    config: AgentConfig = Field(default_factory=AgentConfig)
    
    # Performance metrics
    metrics: AgentMetrics = Field(default_factory=AgentMetrics)
    
    # Timestamps
    started_at: datetime = Field(default_factory=datetime.utcnow)
    last_active_at: Optional[datetime] = None
    last_processed_at: Optional[datetime] = None
    
    # Current activity
    current_task: Optional[str] = None
    current_task_progress: float = 0.0  # 0-100
    
    # Recent detections/insights
    recent_insights: List[Dict[str, Any]] = Field(default_factory=list)
    
    # Error tracking
    last_error: Optional[str] = None
    last_error_at: Optional[datetime] = None
    error_count: int = 0
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class AgentCommand(BaseModel):
    """Command to send to an agent"""
    command: str  # start, stop, pause, resume, reset, configure
    params: Dict[str, Any] = Field(default_factory=dict)
    issued_by: Optional[str] = None


class AgentInsight(BaseModel):
    """An insight or detection from an agent"""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    agent_type: AgentType
    agent_id: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    insight_type: str
    severity: str
    confidence: float  # 0-1
    title: str
    description: str
    affected_sensors: List[str] = Field(default_factory=list)
    affected_segments: List[str] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }


class MultiAgentStatus(BaseModel):
    """Status of all agents"""
    agents: List[AgentStatusModel]
    overall_health: AgentHealth
    active_agents: int
    total_agents: int
    system_uptime_seconds: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    
    class Config:
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }
