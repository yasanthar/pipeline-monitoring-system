"""
Alert generation and management service
"""
import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Callable
from collections import defaultdict

from models.alert import (
    Alert, AlertCreate, AlertType, AlertSeverity, 
    AlertStatus, AlertSummary, AlertHistoryEntry
)
from config.settings import settings
from config.logging_config import get_logger

logger = get_logger(__name__)


class AlertService:
    """Service for managing alerts and notifications"""
    
    def __init__(self):
        self._alerts: Dict[str, Alert] = {}
        self._alert_history: List[AlertHistoryEntry] = []
        self._callbacks: List[Callable[[Alert], None]] = []
        self._lock = asyncio.Lock()
        self._escalation_task: Optional[asyncio.Task] = None
        logger.info("AlertService initialized")
    
    async def start(self):
        """Start background tasks"""
        self._escalation_task = asyncio.create_task(
            self._escalation_monitoring_loop()
        )
        logger.info("AlertService started")
    
    async def stop(self):
        """Stop background tasks"""
        if self._escalation_task:
            self._escalation_task.cancel()
            try:
                await self._escalation_task
            except asyncio.CancelledError:
                pass
        logger.info("AlertService stopped")
    
    async def create_alert(self, alert_create: AlertCreate) -> Alert:
        """Create a new alert"""
        async with self._lock:
            alert = Alert(
                type=alert_create.type,
                severity=alert_create.severity,
                title=alert_create.title,
                description=alert_create.description,
                sensor_id=alert_create.sensor_id,
                pipeline_segment_id=alert_create.pipeline_segment_id,
                location=alert_create.location,
                latitude=alert_create.latitude,
                longitude=alert_create.longitude,
                kilometer_marker=alert_create.kilometer_marker,
                value=alert_create.value,
                threshold=alert_create.threshold,
                unit=alert_create.unit,
                metadata=alert_create.metadata
            )
            
            # Set auto-escalation time for unacknowledged alerts
            if alert.severity in [AlertSeverity.CRITICAL, AlertSeverity.HIGH]:
                alert.auto_escalate_at = datetime.utcnow() + timedelta(
                    minutes=settings.ALERT_AUTO_ESCALATION_MINUTES
                )
            
            self._alerts[alert.id] = alert
            
            # Add to history
            self._alert_history.append(AlertHistoryEntry(
                alert_id=alert.id,
                timestamp=alert.created_at,
                from_status=AlertStatus.NEW,
                to_status=AlertStatus.NEW
            ))
            
            logger.warning(
                f"Alert created: {alert.title}",
                alert_id=alert.id,
                severity=alert.severity.value,
                type=alert.type.value
            )
            
            # Notify callbacks
            await self._notify_callbacks(alert)
            
            return alert
    
    async def acknowledge_alert(
        self, 
        alert_id: str, 
        acknowledged_by: str,
        notes: Optional[str] = None
    ) -> Optional[Alert]:
        """Acknowledge an alert"""
        async with self._lock:
            alert = self._alerts.get(alert_id)
            if not alert:
                return None
            
            old_status = alert.status
            alert.status = AlertStatus.ACKNOWLEDGED
            alert.acknowledged_at = datetime.utcnow()
            alert.acknowledged_by = acknowledged_by
            alert.auto_escalate_at = None  # Cancel escalation
            
            # Add to history
            self._alert_history.append(AlertHistoryEntry(
                alert_id=alert.id,
                timestamp=datetime.utcnow(),
                from_status=old_status,
                to_status=AlertStatus.ACKNOWLEDGED,
                changed_by=acknowledged_by,
                notes=notes
            ))
            
            logger.info(
                f"Alert acknowledged: {alert.title}",
                alert_id=alert.id,
                acknowledged_by=acknowledged_by
            )
            
            await self._notify_callbacks(alert)
            return alert
    
    async def resolve_alert(
        self, 
        alert_id: str, 
        resolved_by: str,
        notes: str
    ) -> Optional[Alert]:
        """Resolve an alert"""
        async with self._lock:
            alert = self._alerts.get(alert_id)
            if not alert:
                return None
            
            old_status = alert.status
            alert.status = AlertStatus.RESOLVED
            alert.resolved_at = datetime.utcnow()
            alert.resolved_by = resolved_by
            alert.resolution_notes = notes
            alert.auto_escalate_at = None
            
            # Add to history
            self._alert_history.append(AlertHistoryEntry(
                alert_id=alert.id,
                timestamp=datetime.utcnow(),
                from_status=old_status,
                to_status=AlertStatus.RESOLVED,
                changed_by=resolved_by,
                notes=notes
            ))
            
            logger.info(
                f"Alert resolved: {alert.title}",
                alert_id=alert.id,
                resolved_by=resolved_by
            )
            
            await self._notify_callbacks(alert)
            return alert
    
    async def escalate_alert(
        self, 
        alert_id: str,
        escalated_by: Optional[str] = None
    ) -> Optional[Alert]:
        """Escalate an alert to higher severity"""
        async with self._lock:
            alert = self._alerts.get(alert_id)
            if not alert:
                return None
            
            old_status = alert.status
            alert.status = AlertStatus.ESCALATED
            alert.escalated_at = datetime.utcnow()
            alert.escalation_count += 1
            
            # Increase severity if possible
            severity_map = {
                AlertSeverity.LOW: AlertSeverity.MEDIUM,
                AlertSeverity.MEDIUM: AlertSeverity.HIGH,
                AlertSeverity.HIGH: AlertSeverity.CRITICAL
            }
            
            if alert.severity in severity_map:
                alert.severity = severity_map[alert.severity]
            
            # Add to history
            self._alert_history.append(AlertHistoryEntry(
                alert_id=alert.id,
                timestamp=datetime.utcnow(),
                from_status=old_status,
                to_status=AlertStatus.ESCALATED,
                changed_by=escalated_by or "system",
                notes=f"Escalation #{alert.escalation_count}"
            ))
            
            logger.warning(
                f"Alert escalated: {alert.title}",
                alert_id=alert.id,
                escalation_count=alert.escalation_count,
                new_severity=alert.severity.value
            )
            
            await self._notify_callbacks(alert)
            return alert
    
    async def get_alert(self, alert_id: str) -> Optional[Alert]:
        """Get a specific alert"""
        async with self._lock:
            return self._alerts.get(alert_id)
    
    async def get_alerts(
        self,
        status: Optional[AlertStatus] = None,
        severity: Optional[AlertSeverity] = None,
        alert_type: Optional[AlertType] = None,
        sensor_id: Optional[str] = None,
        limit: int = 100,
        offset: int = 0
    ) -> List[Alert]:
        """Get alerts with optional filtering"""
        async with self._lock:
            alerts = list(self._alerts.values())
            
            if status:
                alerts = [a for a in alerts if a.status == status]
            if severity:
                alerts = [a for a in alerts if a.severity == severity]
            if alert_type:
                alerts = [a for a in alerts if a.type == alert_type]
            if sensor_id:
                alerts = [a for a in alerts if a.sensor_id == sensor_id]
            
            # Sort by created_at desc
            alerts.sort(key=lambda a: a.created_at, reverse=True)
            
            return alerts[offset:offset + limit]
    
    async def get_alert_summary(self) -> AlertSummary:
        """Get summary statistics for alerts"""
        async with self._lock:
            alerts = list(self._alerts.values())
            
            by_severity = defaultdict(int)
            by_type = defaultdict(int)
            
            for alert in alerts:
                by_severity[alert.severity] += 1
                by_type[alert.type] += 1
            
            return AlertSummary(
                total_count=len(alerts),
                new_count=sum(1 for a in alerts if a.status == AlertStatus.NEW),
                acknowledged_count=sum(1 for a in alerts if a.status == AlertStatus.ACKNOWLEDGED),
                in_progress_count=sum(1 for a in alerts if a.status == AlertStatus.IN_PROGRESS),
                resolved_count=sum(1 for a in alerts if a.status == AlertStatus.RESOLVED),
                escalated_count=sum(1 for a in alerts if a.status == AlertStatus.ESCALATED),
                by_severity=dict(by_severity),
                by_type=dict(by_type)
            )
    
    async def dismiss_old_alerts(self, days: int = 90):
        """Dismiss alerts older than specified days"""
        async with self._lock:
            cutoff = datetime.utcnow() - timedelta(days=days)
            dismissed = []
            
            for alert_id, alert in list(self._alerts.items()):
                if alert.created_at < cutoff and alert.status not in [
                    AlertStatus.NEW, AlertStatus.ACKNOWLEDGED, AlertStatus.IN_PROGRESS
                ]:
                    alert.status = AlertStatus.DISMISSED
                    dismissed.append(alert_id)
            
            logger.info(f"Dismissed {len(dismissed)} old alerts")
            return dismissed
    
    async def register_callback(self, callback: Callable[[Alert], None]):
        """Register a callback for alert events"""
        self._callbacks.append(callback)
    
    async def _notify_callbacks(self, alert: Alert):
        """Notify all registered callbacks including Telegram"""
        for callback in self._callbacks:
            try:
                if asyncio.iscoroutinefunction(callback):
                    await callback(alert)
                else:
                    callback(alert)
            except Exception as e:
                logger.error(f"Error in alert callback: {e}")
        
        # Send Telegram notification
        try:
            from services.telegram_service import telegram_service
            await telegram_service.send_alert(alert)
        except Exception as e:
            logger.error(f"Error sending Telegram notification: {e}")
    
    async def _escalation_monitoring_loop(self):
        """Background task to monitor and auto-escalate unacknowledged alerts"""
        while True:
            try:
                await asyncio.sleep(60)  # Check every minute
                
                async with self._lock:
                    now = datetime.utcnow()
                    
                    for alert in self._alerts.values():
                        if (
                            alert.status == AlertStatus.NEW 
                            and alert.auto_escalate_at 
                            and alert.auto_escalate_at <= now
                        ):
                            await self.escalate_alert(alert.id, "auto-escalation")
                            
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in escalation monitoring: {e}")


# Global alert service instance
alert_service = AlertService()
