"""
Base agent class for all AI agents in the pipeline monitoring system
"""
import asyncio
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Dict, Any, Optional
from enum import Enum

from config.logging_config import get_logger
from services.websocket_manager import websocket_manager

logger = get_logger(__name__)


class AgentStatus(str, Enum):
    """Agent operational status"""
    IDLE = "idle"
    RUNNING = "running"
    BUSY = "busy"
    ERROR = "error"
    DISABLED = "disabled"


class BaseAgent(ABC):
    """Base class for all AI agents"""
    
    def __init__(self, agent_id: str, name: str, description: str):
        self.agent_id = agent_id
        self.name = name
        self.description = description
        self.status = AgentStatus.IDLE
        self._running = False
        self._task: Optional[asyncio.Task] = None
        self._last_run: Optional[datetime] = None
        self._metrics: Dict[str, Any] = {
            "runs": 0,
            "errors": 0,
            "avg_processing_time_ms": 0
        }
        self._config: Dict[str, Any] = {}
        self.logger = get_logger(f"agent.{agent_id}")
    
    async def start(self):
        """Start the agent's processing loop"""
        if self._running:
            return
        
        self._running = True
        self.status = AgentStatus.RUNNING
        self._task = asyncio.create_task(self._main_loop())
        
        await self._broadcast_status()
        self.logger.info(f"Agent {self.name} started")
    
    async def stop(self):
        """Stop the agent gracefully"""
        self._running = False
        
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
        
        self.status = AgentStatus.IDLE
        await self._broadcast_status()
        self.logger.info(f"Agent {self.name} stopped")
    
    async def _main_loop(self):
        """Main agent processing loop"""
        while self._running:
            try:
                start_time = datetime.utcnow()
                
                self.status = AgentStatus.BUSY
                await self._broadcast_status()
                
                # Execute agent-specific logic
                await self._process()
                
                # Update metrics
                processing_time = (datetime.utcnow() - start_time).total_seconds() * 1000
                self._update_metrics(processing_time)
                
                self._last_run = datetime.utcnow()
                self.status = AgentStatus.RUNNING
                await self._broadcast_status()
                
                # Wait before next run
                await asyncio.sleep(self._get_interval())
                
            except asyncio.CancelledError:
                break
            except Exception as e:
                self.logger.error(f"Error in agent {self.name}: {e}")
                self._metrics["errors"] += 1
                self.status = AgentStatus.ERROR
                await self._broadcast_status()
                await asyncio.sleep(5)  # Short delay before retry
    
    @abstractmethod
    async def _process(self):
        """Agent-specific processing logic - to be implemented by subclasses"""
        pass
    
    @abstractmethod
    def _get_interval(self) -> float:
        """Get the processing interval in seconds - to be implemented by subclasses"""
        pass
    
    def _update_metrics(self, processing_time_ms: float):
        """Update agent metrics with new processing time"""
        self._metrics["runs"] += 1
        
        # Exponential moving average for processing time
        alpha = 0.3
        current_avg = self._metrics["avg_processing_time_ms"]
        self._metrics["avg_processing_time_ms"] = (
            alpha * processing_time_ms + (1 - alpha) * current_avg
        ) if current_avg > 0 else processing_time_ms
    
    async def _broadcast_status(self):
        """Broadcast agent status via WebSocket"""
        try:
            await websocket_manager.broadcast_agent_status(self.get_status())
        except Exception as e:
            self.logger.debug(f"Failed to broadcast agent status: {e}")
    
    def get_status(self) -> Dict[str, Any]:
        """Get current agent status"""
        return {
            "agent_id": self.agent_id,
            "name": self.name,
            "description": self.description,
            "status": self.status,
            "last_run": self._last_run.isoformat() if self._last_run else None,
            "metrics": self._metrics,
            "config": self._config
        }
    
    def update_config(self, config: Dict[str, Any]):
        """Update agent configuration"""
        self._config.update(config)
        self.logger.info(f"Agent {self.name} config updated", config=config)
    
    async def handle_event(self, event_type: str, event_data: Dict[str, Any]):
        """Handle external events - can be overridden by subclasses"""
        pass
