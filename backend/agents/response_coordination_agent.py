"""
Response Coordination Agent
Orchestrates emergency response and coordinates actions during incidents
"""
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional, Set
from collections import defaultdict
from enum import Enum

from agents.base_agent import BaseAgent
from models.agent_status import AgentType, AgentInsight
from models.alert import Alert, AlertType, AlertSeverity, AlertStatus
from models.sensor import Sensor
from services.alert_service import alert_service
from services.sensor_service import sensor_service
from services.websocket_manager import websocket_manager
from config.logging_config import get_logger

logger = get_logger(__name__)


class IncidentStatus(str, Enum):
    DETECTED = "detected"
    ASSESSING = "assessing"
    RESPONDING = "responding"
    CONTAINED = "contained"
    RESOLVED = "resolved"
    CLOSED = "closed"


class ResponseCoordinationAgent(BaseAgent):
    """
    AI Agent that coordinates emergency response by:
    - Monitoring for critical incidents
    - Triggering automated response procedures
    - Coordinating between multiple agents
    - Managing incident lifecycle
    - Escalating when necessary
    """
    
    def _get_interval(self) -> float:
        """Get processing interval in seconds"""
        return 5.0  # Check frequently for incidents
    
    def __init__(self):
        super().__init__(
            agent_id="response_coordination",
            name="Response Coordination Agent",
            description="Managing emergency response and dispatch coordination"
        )
        
        # Incident tracking
        self._active_incidents: Dict[str, Dict[str, Any]] = {}
        self._incident_history: List[Dict[str, Any]] = []
        
        # Response procedures
        self._response_procedures: Dict[AlertType, List[Dict]] = {}
        self._initialize_response_procedures()
        
        # Coordination state
        self._agent_insights_buffer: List[AgentInsight] = []
        self._coordination_state: Dict[str, Any] = {
            "emergency_mode": False,
            "isolated_segments": set(),
            "dispatched_teams": [],
            "notifications_sent": []
        }
    
    def _initialize_response_procedures(self):
        """Initialize automated response procedures for different alert types"""
        self._response_procedures = {
            AlertType.LEAK_DETECTED: [
                {"action": "isolate_segment", "priority": 1, "auto": True},
                {"action": "dispatch_emergency_team", "priority": 2, "auto": True},
                {"action": "notify_operations_center", "priority": 3, "auto": True},
                {"action": "activate_monitoring", "priority": 4, "auto": True},
                {"action": "alert_local_authorities", "priority": 5, "auto": False}
            ],
            AlertType.PRESSURE_ANOMALY: [
                {"action": "adjust_pressure", "priority": 1, "auto": False},
                {"action": "notify_operators", "priority": 2, "auto": True},
                {"action": "increase_monitoring", "priority": 3, "auto": True}
            ],
            AlertType.EQUIPMENT_FAILURE: [
                {"action": "activate_backup_system", "priority": 1, "auto": True},
                {"action": "dispatch_maintenance", "priority": 2, "auto": True},
                {"action": "notify_maintenance_team", "priority": 3, "auto": True}
            ],
            AlertType.GAS_DETECTION: [
                {"action": "evacuate_area", "priority": 1, "auto": False},
                {"action": "dispatch_hazmat_team", "priority": 2, "auto": True},
                {"action": "notify_emergency_services", "priority": 3, "auto": True}
            ]
        }
    
    async def _initialize(self):
        """Initialize the response coordination agent"""
        logger.info("Response Coordination Agent initialized")
        
        # Register for alert callbacks
        await alert_service.register_callback(self._on_alert_created)
    
    async def _process(self):
        """Main processing loop for incident coordination"""
        # Process active incidents
        await self._monitor_active_incidents()
        
        # Check for incident escalation needs
        await self._check_escalation_needs()
        
        # Update coordination state
        await self._update_coordination_state()
        
        # Cleanup resolved incidents
        await self._cleanup_resolved_incidents()
    
    async def _on_alert_created(self, alert: Alert):
        """Handle new alert notifications"""
        # Check if this alert should trigger incident response
        if alert.severity in [AlertSeverity.CRITICAL, AlertSeverity.HIGH]:
            await self._initiate_incident_response(alert)
    
    async def _initiate_incident_response(self, alert: Alert):
        """Initiate response to a new critical incident"""
        incident_id = f"INC-{datetime.utcnow().strftime('%Y%m%d-%H%M%S')}-{alert.id[:8]}"
        
        # Check if already tracking this alert
        for inc_id, incident in self._active_incidents.items():
            if incident.get("alert_id") == alert.id:
                return
        
        # Create new incident
        incident = {
            "id": incident_id,
            "alert_id": alert.id,
            "type": alert.type,
            "severity": alert.severity,
            "status": IncidentStatus.DETECTED,
            "location": alert.location,
            "latitude": alert.latitude,
            "longitude": alert.longitude,
            "kilometer_marker": alert.kilometer_marker,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
            "actions_taken": [],
            "actions_pending": [],
            "related_insights": [],
            "response_team_dispatched": False
        }
        
        self._active_incidents[incident_id] = incident
        
        logger.critical(
            f"Incident {incident_id} initiated for {alert.type.value}",
            location=alert.location,
            severity=alert.severity.value
        )
        
        # Execute automated response procedures
        await self._execute_response_procedures(incident)
        
        # Emit coordination insight
        insight = AgentInsight(
            agent_type=self.agent_type,
            agent_id=self._status.id,
            insight_type="incident_initiated",
            severity=alert.severity.value,
            confidence=0.95,
            title=f"Incident Response Initiated: {alert.title}",
            description=f"Incident {incident_id} has been created for {alert.type.value}. Automated response procedures are being executed.",
            affected_sensors=[alert.sensor_id] if alert.sensor_id else [],
            recommendations=[
                "Monitor incident status dashboard",
                "Acknowledge incident when response team is dispatched",
                "Follow emergency response protocol"
            ],
            metadata={
                "incident_id": incident_id,
                "alert_id": alert.id,
                "location": alert.location
            }
        )
        
        await self._emit_insight(insight)
        
        # Broadcast incident via WebSocket
        await websocket_manager.broadcast({
            "type": "incident_initiated",
            "timestamp": datetime.utcnow().isoformat(),
            "data": {
                "incident_id": incident_id,
                "alert": alert.model_dump(),
                "status": IncidentStatus.DETECTED
            }
        })
    
    async def _execute_response_procedures(self, incident: Dict[str, Any]):
        """Execute automated response procedures for an incident"""
        procedures = self._response_procedures.get(incident["type"], [])
        
        for procedure in sorted(procedures, key=lambda x: x["priority"]):
            action = procedure["action"]
            auto_execute = procedure["auto"]
            
            if auto_execute:
                result = await self._execute_action(action, incident)
                incident["actions_taken"].append({
                    "action": action,
                    "timestamp": datetime.utcnow(),
                    "result": result,
                    "automated": True
                })
            else:
                incident["actions_pending"].append({
                    "action": action,
                    "priority": procedure["priority"],
                    "requested_at": datetime.utcnow()
                })
        
        incident["status"] = IncidentStatus.RESPONDING
        incident["updated_at"] = datetime.utcnow()
    
    async def _execute_action(self, action: str, incident: Dict[str, Any]) -> str:
        """Execute a specific response action"""
        try:
            if action == "isolate_segment":
                return await self._isolate_segment(incident)
            elif action == "dispatch_emergency_team":
                return await self._dispatch_team(incident, "emergency")
            elif action == "dispatch_maintenance":
                return await self._dispatch_team(incident, "maintenance")
            elif action == "dispatch_hazmat_team":
                return await self._dispatch_team(incident, "hazmat")
            elif action == "notify_operations_center":
                return await self._send_notification("operations_center", incident)
            elif action == "notify_emergency_services":
                return await self._send_notification("emergency_services", incident)
            elif action == "activate_monitoring":
                return await self._activate_enhanced_monitoring(incident)
            elif action == "activate_backup_system":
                return await self._activate_backup(incident)
            else:
                return f"Unknown action: {action}"
        except Exception as e:
            logger.error(f"Error executing action {action}: {e}")
            return f"failed: {str(e)}"
    
    async def _isolate_segment(self, incident: Dict[str, Any]) -> str:
        """Isolate a pipeline segment"""
        km = incident.get("kilometer_marker")
        if km is not None:
            # In production, this would trigger actual valve closures
            segment_id = f"segment_{int(km / 50)}"
            self._coordination_state["isolated_segments"].add(segment_id)
            
            logger.warning(f"Segment isolation initiated at KM {km}")
            
            # Notify via WebSocket
            await websocket_manager.broadcast_system_message(
                f"AUTOMATED: Pipeline segment isolation initiated at {incident.get('location')}",
                level="warning"
            )
            
            return f"segment_{segment_id}_isolated"
        return "no_location_specified"
    
    async def _dispatch_team(self, incident: Dict[str, Any], team_type: str) -> str:
        """Dispatch a response team"""
        dispatch_info = {
            "team_type": team_type,
            "location": incident.get("location"),
            "latitude": incident.get("latitude"),
            "longitude": incident.get("longitude"),
            "dispatched_at": datetime.utcnow().isoformat(),
            "estimated_arrival": (datetime.utcnow() + timedelta(minutes=30)).isoformat()
        }
        
        self._coordination_state["dispatched_teams"].append(dispatch_info)
        incident["response_team_dispatched"] = True
        
        logger.info(f"{team_type.title()} team dispatched to {incident.get('location')}")
        
        return f"{team_type}_team_dispatched"
    
    async def _send_notification(self, recipient: str, incident: Dict[str, Any]) -> str:
        """Send notification to specified recipient"""
        notification = {
            "recipient": recipient,
            "incident_id": incident["id"],
            "type": incident["type"],
            "severity": incident["severity"],
            "location": incident.get("location"),
            "timestamp": datetime.utcnow().isoformat()
        }
        
        self._coordination_state["notifications_sent"].append(notification)
        
        logger.info(f"Notification sent to {recipient} for incident {incident['id']}")
        
        return f"notification_sent_to_{recipient}"
    
    async def _activate_enhanced_monitoring(self, incident: Dict[str, Any]) -> str:
        """Activate enhanced monitoring for incident area"""
        # Update shared state to signal other agents
        self.update_shared_state("enhanced_monitoring", {
            "active": True,
            "location": incident.get("location"),
            "kilometer_marker": incident.get("kilometer_marker"),
            "radius_km": 5.0,
            "activated_at": datetime.utcnow().isoformat()
        })
        
        return "enhanced_monitoring_activated"
    
    async def _activate_backup(self, incident: Dict[str, Any]) -> str:
        """Activate backup systems"""
        logger.info("Backup systems activation requested")
        return "backup_systems_activated"
    
    async def _monitor_active_incidents(self):
        """Monitor and update status of active incidents"""
        for incident_id, incident in list(self._active_incidents.items()):
            # Check if alert has been resolved
            alert = await alert_service.get_alert(incident["alert_id"])
            if alert and alert.status in [AlertStatus.RESOLVED, AlertStatus.DISMISSED]:
                incident["status"] = IncidentStatus.RESOLVED
                incident["updated_at"] = datetime.utcnow()
                
                # Move to history
                self._incident_history.append(incident)
                del self._active_incidents[incident_id]
                
                logger.info(f"Incident {incident_id} resolved")
                
                # Emit resolution insight
                insight = AgentInsight(
                    agent_type=self.agent_type,
                    agent_id=self._status.id,
                    insight_type="incident_resolved",
                    severity="info",
                    confidence=1.0,
                    title=f"Incident Resolved: {incident_id}",
                    description=f"Incident {incident_id} has been resolved.",
                    affected_sensors=[],
                    metadata={"incident_id": incident_id}
                )
                await self._emit_insight(insight)
    
    async def _check_escalation_needs(self):
        """Check if any incidents need escalation"""
        for incident_id, incident in self._active_incidents.items():
            time_active = (datetime.utcnow() - incident["created_at"]).total_seconds() / 60
            
            # Escalate if critical incident not resolved in 15 minutes
            if incident["severity"] == AlertSeverity.CRITICAL and time_active > 15:
                if not any(a["action"] == "escalated" for a in incident["actions_taken"]):
                    await self._escalate_incident(incident)
    
    async def _escalate_incident(self, incident: Dict[str, Any]):
        """Escalate an incident"""
        incident["actions_taken"].append({
            "action": "escalated",
            "timestamp": datetime.utcnow(),
            "result": "incident_escalated_to_senior_management",
            "automated": True
        })
        
        logger.critical(f"Incident {incident['id']} escalated")
        
        # Emit escalation insight
        insight = AgentInsight(
            agent_type=self.agent_type,
            agent_id=self._status.id,
            insight_type="incident_escalated",
            severity="critical",
            confidence=1.0,
            title=f"Incident Escalated: {incident['id']}",
            description=f"Incident {incident['id']} has been escalated due to extended response time.",
            affected_sensors=[],
            recommendations=[
                "Senior management notified",
                "Additional resources allocated",
                "Review response procedures"
            ],
            metadata={"incident_id": incident["id"]}
        )
        
        await self._emit_insight(insight)
    
    async def _update_coordination_state(self):
        """Update shared coordination state"""
        self._coordination_state["emergency_mode"] = any(
            inc["severity"] == AlertSeverity.CRITICAL 
            for inc in self._active_incidents.values()
        )
        
        self.update_shared_state("response_coordination", self._coordination_state)
    
    async def _cleanup_resolved_incidents(self):
        """Clean up old resolved incidents from history"""
        cutoff = datetime.utcnow() - timedelta(days=7)
        self._incident_history = [
            inc for inc in self._incident_history 
            if inc.get("updated_at", datetime.min) > cutoff
        ]
    
    async def handle_command(self, command: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """Handle commands sent to the agent"""
        if command == "get_incidents":
            status = params.get("status")
            if status == "active":
                return {"status": "success", "data": list(self._active_incidents.values())}
            elif status == "history":
                return {"status": "success", "data": self._incident_history}
            return {"status": "success", "data": {
                "active": list(self._active_incidents.values()),
                "history": self._incident_history
            }}
        
        elif command == "manual_action":
            incident_id = params.get("incident_id")
            action = params.get("action")
            
            if incident_id in self._active_incidents:
                result = await self._execute_action(action, self._active_incidents[incident_id])
                return {"status": "success", "result": result}
            return {"status": "error", "message": "Incident not found"}
        
        elif command == "resolve_incident":
            incident_id = params.get("incident_id")
            if incident_id in self._active_incidents:
                self._active_incidents[incident_id]["status"] = IncidentStatus.RESOLVED
                return {"status": "success", "message": "Incident marked as resolved"}
            return {"status": "error", "message": "Incident not found"}
        
        return {"status": "error", "message": f"Unknown command: {command}"}
    
    async def _cleanup(self):
        """Cleanup resources"""
        self._active_incidents.clear()
        self._incident_history.clear()
        logger.info("Response Coordination Agent cleaned up")


# Global agent instance
response_coordination_agent = ResponseCoordinationAgent()
