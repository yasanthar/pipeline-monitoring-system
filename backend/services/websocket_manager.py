"""
WebSocket connection manager for real-time communication
"""
import asyncio
import json
from typing import List, Dict, Set, Callable, Any
from fastapi import WebSocket, WebSocketDisconnect
from datetime import datetime

from config.settings import settings
from config.logging_config import get_logger

logger = get_logger(__name__)


class WebSocketManager:
    """Manages WebSocket connections and message broadcasting"""
    
    def __init__(self):
        self._connections: Dict[str, WebSocket] = {}
        self._connection_metadata: Dict[str, Dict[str, Any]] = {}
        self._subscriptions: Dict[str, Set[str]] = {
            "sensors": set(),
            "alerts": set(),
            "agents": set(),
            "pipeline": set(),
            "all": set()
        }
        self._message_queue: asyncio.Queue = asyncio.Queue()
        self._lock = asyncio.Lock()
        self._running = False
        self._broadcast_task: asyncio.Task = None
        
    async def start(self):
        """Start the WebSocket manager"""
        self._running = True
        self._broadcast_task = asyncio.create_task(self._broadcast_loop())
        logger.info("WebSocketManager started")
    
    async def stop(self):
        """Stop the WebSocket manager and close all connections"""
        self._running = False
        
        # Close all connections
        async with self._lock:
            for conn_id, websocket in list(self._connections.items()):
                try:
                    await websocket.close()
                except Exception:
                    pass
            self._connections.clear()
            self._connection_metadata.clear()
            for sub in self._subscriptions.values():
                sub.clear()
        
        if self._broadcast_task:
            self._broadcast_task.cancel()
            try:
                await self._broadcast_task
            except asyncio.CancelledError:
                pass
        
        logger.info("WebSocketManager stopped")
    
    async def connect(
        self, 
        websocket: WebSocket, 
        client_id: str,
        subscriptions: List[str] = None
    ):
        """Accept a new WebSocket connection"""
        await websocket.accept()
        
        async with self._lock:
            self._connections[client_id] = websocket
            self._connection_metadata[client_id] = {
                "connected_at": datetime.utcnow(),
                "subscriptions": subscriptions or ["all"],
                "client_info": {}
            }
            
            # Add to subscription groups
            for sub in (subscriptions or ["all"]):
                if sub in self._subscriptions:
                    self._subscriptions[sub].add(client_id)
        
        logger.info(f"Client {client_id} connected", subscriptions=subscriptions)
        
        # Send welcome message
        await self.send_to_client(client_id, {
            "type": "connection_established",
            "client_id": client_id,
            "timestamp": datetime.utcnow().isoformat(),
            "message": "Connected to Pipeline Monitoring System"
        })
    
    async def disconnect(self, client_id: str):
        """Remove a WebSocket connection"""
        async with self._lock:
            if client_id in self._connections:
                del self._connections[client_id]
            
            if client_id in self._connection_metadata:
                del self._connection_metadata[client_id]
            
            # Remove from all subscriptions
            for sub_set in self._subscriptions.values():
                sub_set.discard(client_id)
        
        logger.info(f"Client {client_id} disconnected")
    
    async def send_to_client(self, client_id: str, message: Dict[str, Any]):
        """Send a message to a specific client"""
        try:
            async with self._lock:
                websocket = self._connections.get(client_id)
            
            if websocket:
                await websocket.send_json(message)
        except Exception as e:
            logger.error(f"Error sending to client {client_id}: {e}")
            await self.disconnect(client_id)
    
    async def broadcast(self, message: Dict[str, Any], channel: str = "all"):
        """Broadcast a message to all subscribed clients"""
        await self._message_queue.put({"message": message, "channel": channel})
    
    async def _broadcast_loop(self):
        """Background loop to process broadcast queue"""
        while self._running:
            try:
                item = await asyncio.wait_for(
                    self._message_queue.get(), 
                    timeout=1.0
                )
                
                message = item["message"]
                channel = item["channel"]
                
                async with self._lock:
                    # Get target clients
                    target_clients = self._subscriptions.get(channel, set()).copy()
                    if channel != "all":
                        target_clients.update(self._subscriptions.get("all", set()))
                    
                    # Send to all target clients
                    disconnected = []
                    for client_id in target_clients:
                        websocket = self._connections.get(client_id)
                        if websocket:
                            try:
                                await websocket.send_json(message)
                            except Exception:
                                disconnected.append(client_id)
                        else:
                            disconnected.append(client_id)
                    
                    # Clean up disconnected clients
                    for client_id in disconnected:
                        await self.disconnect(client_id)
                        
            except asyncio.TimeoutError:
                continue
            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Error in broadcast loop: {e}")
    
    async def broadcast_sensor_reading(self, reading: Any):
        """Broadcast a sensor reading to all sensor subscribers"""
        await self.broadcast({
            "type": "sensor_reading",
            "timestamp": datetime.utcnow().isoformat(),
            "data": reading.model_dump() if hasattr(reading, 'model_dump') else reading
        }, channel="sensors")
    
    async def broadcast_alert(self, alert: Any):
        """Broadcast an alert to all alert subscribers"""
        await self.broadcast({
            "type": "alert",
            "timestamp": datetime.utcnow().isoformat(),
            "data": alert.model_dump() if hasattr(alert, 'model_dump') else alert
        }, channel="alerts")
    
    async def broadcast_agent_status(self, agent_status: Any):
        """Broadcast agent status update"""
        await self.broadcast({
            "type": "agent_status",
            "timestamp": datetime.utcnow().isoformat(),
            "data": agent_status.model_dump() if hasattr(agent_status, 'model_dump') else agent_status
        }, channel="agents")
    
    async def broadcast_pipeline_update(self, pipeline_data: Dict[str, Any]):
        """Broadcast pipeline health update"""
        await self.broadcast({
            "type": "pipeline_update",
            "timestamp": datetime.utcnow().isoformat(),
            "data": pipeline_data
        }, channel="pipeline")
    
    async def broadcast_system_message(self, message: str, level: str = "info"):
        """Broadcast a system message"""
        await self.broadcast({
            "type": "system_message",
            "timestamp": datetime.utcnow().isoformat(),
            "level": level,
            "message": message
        })
    
    def get_connection_count(self) -> int:
        """Get the number of active connections"""
        return len(self._connections)
    
    def get_subscription_stats(self) -> Dict[str, int]:
        """Get subscription statistics"""
        return {
            channel: len(clients) 
            for channel, clients in self._subscriptions.items()
        }


# Global WebSocket manager instance
websocket_manager = WebSocketManager()
