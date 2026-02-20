"""
Pipeline Monitoring System - Main Application
FastAPI backend with WebSocket support for real-time monitoring
"""
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Optional
import uuid

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Configuration and logging
from config.settings import settings
from config.logging_config import configure_logging, get_logger

# Models
from models.sensor import Sensor, SensorReading, SensorType, SensorStatus, SensorSummary
from models.alert import Alert, AlertCreate, AlertAcknowledge, AlertResolve, AlertSummary, AlertStatus, AlertSeverity, AlertType
from models.pipeline import PipelineHealthMetrics
from models.agent_status import AgentStatusModel, MultiAgentStatus, AgentType

# Services
from services.sensor_service import sensor_service
from services.alert_service import alert_service
from services.websocket_manager import websocket_manager
from services.data_simulator import data_simulator

# Agents
from agents.leak_detection_agent import LeakDetectionAgent
from agents.anomaly_detection_agent import AnomalyDetectionAgent
from agents.predictive_maintenance_agent import PredictiveMaintenanceAgent
from agents.response_coordination_agent import ResponseCoordinationAgent
from agents.digital_twin_agent import DigitalTwinAgent

# Configure logging
configure_logging()
logger = get_logger(__name__)

# Agent instances
agents: dict[AgentType, any] = {}


async def initialize_agents():
    """Initialize and start all AI agents"""
    global agents
    
    logger.info("Initializing AI agents...")
    
    # Create agent instances
    agents[AgentType.LEAK_DETECTION] = LeakDetectionAgent()
    agents[AgentType.ANOMALY_DETECTION] = AnomalyDetectionAgent()
    agents[AgentType.PREDICTIVE_MAINTENANCE] = PredictiveMaintenanceAgent()
    agents[AgentType.RESPONSE_COORDINATION] = ResponseCoordinationAgent()
    agents[AgentType.DIGITAL_TWIN] = DigitalTwinAgent()
    
    # Start all agents concurrently
    start_tasks = [agent.start() for agent in agents.values()]
    await asyncio.gather(*start_tasks, return_exceptions=True)
    
    logger.info(f"All {len(agents)} agents started successfully")


async def shutdown_agents():
    """Shutdown all AI agents"""
    global agents
    
    logger.info("Shutting down AI agents...")
    
    stop_tasks = [agent.stop() for agent in agents.values()]
    await asyncio.gather(*stop_tasks, return_exceptions=True)
    
    logger.info("All agents stopped")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler"""
    logger.info("=" * 50)
    logger.info(f"Starting {settings.APP_NAME} v{settings.APP_VERSION}")
    logger.info("=" * 50)
    
    # Initialize services
    await sensor_service.initialize_sensors()
    await alert_service.start()
    await websocket_manager.start()
    
    # Initialize and start agents
    await initialize_agents()
    
    # Start data simulator
    await data_simulator.start()
    
    logger.info("Application startup complete")
    
    yield
    
    # Shutdown
    logger.info("Shutting down application...")
    
    await data_simulator.stop()
    await shutdown_agents()
    await alert_service.stop()
    await websocket_manager.stop()
    
    logger.info("Application shutdown complete")


# Create FastAPI app
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-Powered Oil & Gas Pipeline Monitoring System",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================================
# WebSocket Endpoints
# ============================================================================

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """Main WebSocket endpoint for real-time data streaming"""
    client_id = str(uuid.uuid4())
    
    try:
        await websocket_manager.connect(websocket, client_id)
        
        # Send initial data
        sensors = await sensor_service.get_all_sensors()
        await websocket_manager.send_to_client(client_id, {
            "type": "initial_data",
            "sensors_count": len(sensors),
            "timestamp": datetime.utcnow().isoformat()
        })
        
        # Keep connection alive and handle client messages
        while True:
            try:
                # Wait for messages from client
                data = await websocket.receive_json()
                
                # Handle client commands
                if data.get("action") == "subscribe":
                    channel = data.get("channel", "all")
                    await websocket_manager.send_to_client(client_id, {
                        "type": "subscription_confirmed",
                        "channel": channel
                    })
                
                elif data.get("action") == "ping":
                    await websocket_manager.send_to_client(client_id, {
                        "type": "pong",
                        "timestamp": datetime.utcnow().isoformat()
                    })
                    
            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"WebSocket error for client {client_id}: {e}")
                break
                
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
    finally:
        await websocket_manager.disconnect(client_id)


# ============================================================================
# Sensor API Endpoints
# ============================================================================

@app.get("/api/sensors", response_model=List[Sensor])
async def get_sensors(
    sensor_type: Optional[SensorType] = None,
    status: Optional[SensorStatus] = None
):
    """Get all sensors with optional filtering"""
    if sensor_type:
        return await sensor_service.get_sensors_by_type(sensor_type)
    elif status:
        return await sensor_service.get_sensors_by_status(status)
    else:
        return await sensor_service.get_all_sensors()


@app.get("/api/sensors/{sensor_id}", response_model=Sensor)
async def get_sensor(sensor_id: str):
    """Get a specific sensor by ID"""
    sensor = await sensor_service.get_sensor_by_id(sensor_id)
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")
    return sensor


@app.get("/api/sensors/{sensor_id}/readings")
async def get_sensor_readings(
    sensor_id: str,
    minutes: int = Query(default=60, ge=1, le=1440)
):
    """Get recent readings for a sensor"""
    sensor = await sensor_service.get_sensor_by_id(sensor_id)
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")
    
    readings = await sensor_service.get_recent_readings(sensor_id, minutes)
    return {
        "sensor_id": sensor_id,
        "count": len(readings),
        "readings": [r.model_dump() for r in readings]
    }


@app.get("/api/sensors/{sensor_id}/summary", response_model=SensorSummary)
async def get_sensor_summary(sensor_id: str):
    """Get summary statistics for a sensor"""
    summary = await sensor_service.get_sensor_summary(sensor_id)
    if not summary:
        raise HTTPException(status_code=404, detail="Sensor not found")
    return summary


@app.get("/api/sensors/stats/count")
async def get_sensor_stats():
    """Get sensor count statistics"""
    return await sensor_service.get_sensor_count()


# ============================================================================
# Alert API Endpoints
# ============================================================================

@app.get("/api/alerts", response_model=List[Alert])
async def get_alerts(
    status: Optional[AlertStatus] = None,
    severity: Optional[AlertSeverity] = None,
    alert_type: Optional[AlertType] = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0)
):
    """Get alerts with optional filtering"""
    return await alert_service.get_alerts(
        status=status,
        severity=severity,
        alert_type=alert_type,
        limit=limit,
        offset=offset
    )


@app.get("/api/alerts/summary", response_model=AlertSummary)
async def get_alert_summary():
    """Get alert summary statistics"""
    return await alert_service.get_alert_summary()


@app.get("/api/alerts/{alert_id}", response_model=Alert)
async def get_alert(alert_id: str):
    """Get a specific alert by ID"""
    alert = await alert_service.get_alert(alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str, ack_data: AlertAcknowledge):
    """Acknowledge an alert"""
    alert = await alert_service.acknowledge_alert(
        alert_id, 
        ack_data.acknowledged_by,
        ack_data.notes
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.post("/api/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str, resolve_data: AlertResolve):
    """Resolve an alert"""
    alert = await alert_service.resolve_alert(
        alert_id,
        resolve_data.resolved_by,
        resolve_data.notes
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


# ============================================================================
# Agent API Endpoints
# ============================================================================

@app.get("/api/agents/status", response_model=MultiAgentStatus)
async def get_agent_status():
    """Get status of all AI agents"""
    agent_statuses = [agent.status for agent in agents.values()]
    
    # Calculate overall health
    unhealthy_count = sum(
        1 for s in agent_statuses 
        if s.health.value in ["unhealthy", "degraded"]
    )
    
    from models.agent_status import AgentHealth
    overall_health = (
        AgentHealth.HEALTHY if unhealthy_count == 0 
        else AgentHealth.DEGRADED if unhealthy_count <= 2 
        else AgentHealth.UNHEALTHY
    )
    
    return MultiAgentStatus(
        agents=agent_statuses,
        overall_health=overall_health,
        active_agents=sum(1 for s in agent_statuses if s.status.value in ["running", "processing"]),
        total_agents=len(agent_statuses),
        system_uptime_seconds=(
            agent_statuses[0].metrics.uptime_seconds 
            if agent_statuses else 0
        )
    )


@app.get("/api/agents/{agent_type}/status", response_model=AgentStatusModel)
async def get_single_agent_status(agent_type: str):
    """Get status of a specific agent"""
    try:
        agent_enum = AgentType(agent_type)
        if agent_enum not in agents:
            raise HTTPException(status_code=404, detail="Agent not found")
        return agents[agent_enum].status
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid agent type")


@app.post("/api/agents/{agent_type}/command")
async def send_agent_command(agent_type: str, command: dict):
    """Send a command to an agent"""
    try:
        agent_enum = AgentType(agent_type)
        if agent_enum not in agents:
            raise HTTPException(status_code=404, detail="Agent not found")
        
        cmd = command.get("command")
        params = command.get("params", {})
        
        result = await agents[agent_enum].handle_command(cmd, params)
        return result
        
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid agent type")


# ============================================================================
# Pipeline API Endpoints
# ============================================================================

@app.get("/api/pipeline/health")
async def get_pipeline_health():
    """Get pipeline health score and metrics"""
    sensors = await sensor_service.get_all_sensors()
    alerts_summary = await alert_service.get_alert_summary()
    
    # Count sensor statuses
    online_count = sum(1 for s in sensors if s.status == SensorStatus.ONLINE)
    error_count = sum(1 for s in sensors if s.status == SensorStatus.ERROR)
    
    # Calculate health score
    total_sensors = len(sensors)
    if total_sensors > 0:
        sensor_health = (online_count / total_sensors) * 100
    else:
        sensor_health = 0
    
    # Factor in alerts
    alert_penalty = alerts_summary.critical_alerts_count * 10
    alert_penalty += alerts_summary.new_count * 2
    
    health_score = max(0, sensor_health - alert_penalty)
    
    # Determine status
    if health_score >= 90:
        status = "excellent"
    elif health_score >= 75:
        status = "good"
    elif health_score >= 50:
        status = "fair"
    else:
        status = "poor"
    
    return {
        "health_score": round(health_score, 1),
        "status": status,
        "total_sensors": total_sensors,
        "online_sensors": online_count,
        "offline_sensors": total_sensors - online_count,
        "active_alerts": alerts_summary.total_count,
        "critical_alerts": alerts_summary.critical_alerts_count,
        "last_updated": datetime.utcnow().isoformat()
    }


@app.get("/api/pipeline/flow")
async def get_pipeline_flow():
    """Get current pipeline flow data"""
    digital_twin = agents.get(AgentType.DIGITAL_TWIN)
    if digital_twin:
        state = digital_twin.get_current_state()
        return {
            "flow_simulation": state.get("flow_simulation", {}),
            "segments": state.get("segments", {}),
            "timestamp": datetime.utcnow().isoformat()
        }
    return {"error": "Digital Twin not available"}


# ============================================================================
# Digital Twin API Endpoints
# ============================================================================

@app.get("/api/digital-twin/status")
async def get_digital_twin_status():
    """Get digital twin current state"""
    digital_twin = agents.get(AgentType.DIGITAL_TWIN)
    if digital_twin:
        return digital_twin.get_current_state()
    raise HTTPException(status_code=503, detail="Digital Twin not available")


@app.post("/api/digital-twin/what-if")
async def run_what_if_scenario(scenario: dict):
    """Run a what-if scenario"""
    digital_twin = agents.get(AgentType.DIGITAL_TWIN)
    if not digital_twin:
        raise HTTPException(status_code=503, detail="Digital Twin not available")
    
    name = scenario.get("name", "unnamed")
    changes = scenario.get("changes", {})
    
    result = await digital_twin.run_what_if_scenario(name, changes)
    return result


@app.get("/api/digital-twin/optimize")
async def get_optimization_recommendations():
    """Get operational optimization recommendations"""
    digital_twin = agents.get(AgentType.DIGITAL_TWIN)
    if not digital_twin:
        raise HTTPException(status_code=503, detail="Digital Twin not available")
    
    recommendations = await digital_twin.get_optimization_recommendations()
    return {"recommendations": recommendations}


# ============================================================================
# System API Endpoints
# ============================================================================

@app.get("/api/system/status")
async def get_system_status():
    """Get overall system status"""
    return {
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "timestamp": datetime.utcnow().isoformat(),
        "websocket_connections": websocket_manager.get_connection_count(),
        "simulation_enabled": settings.SIMULATION_ENABLED,
        "agents_running": len([a for a in agents.values() if a.status.status.value in ["running", "processing"]]),
        "total_agents": len(agents)
    }


@app.post("/api/simulation/inject-event")
async def inject_simulation_event(event: dict):
    """Manually inject a test event into the simulation"""
    event_type = event.get("type", "anomaly")
    sensor_id = event.get("sensor_id")
    
    await data_simulator.inject_test_event(event_type, sensor_id)
    
    return {
        "status": "success",
        "message": f"Injected {event_type} event",
        "timestamp": datetime.utcnow().isoformat()
    }


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "documentation": "/docs",
        "websocket": "/ws"
    }


# ============================================================================
# Main Entry Point
# ============================================================================

if __name__ == "__main__":
    import uvicorn
    
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level=settings.LOG_LEVEL.lower()
    )
