# Pipeline Monitoring System - Feature Specification
## Telegram Bot Alerts & Google Maps Integration

**Version:** 1.1.0  
**Date:** February 20, 2026  
**Author:** AI Assistant  
**Repository:** https://github.com/yasanthar/pipeline-monitoring-system

---

## Table of Contents

1. [Overview](#overview)
2. [Feature 1: Telegram Bot for Alerts](#feature-1-telegram-bot-for-alerts)
3. [Feature 2: Google Maps Integration](#feature-2-google-maps-integration)
4. [Sample Coordinates](#sample-coordinates)
5. [Implementation Roadmap](#implementation-roadmap)

---

## Overview

This specification document outlines the addition of two major features:

1. **Telegram Bot Integration** - Real-time alert notifications via Telegram
2. **Google Maps Integration** - Geographic visualization of pipeline network

### Current System Architecture

- **Backend:** Python FastAPI with WebSocket support
- **Frontend:** React + TypeScript + Tailwind CSS + Vite
- **Real-time:** WebSocket for live data streaming
- **AI Agents:** Leak detection, anomaly detection, predictive maintenance
- **Alert System:** Multi-severity alert management with escalation

---

## Feature 1: Telegram Bot for Alerts

### 1.1 Objective

Enable real-time alert notifications to be sent via Telegram bot to subscribed users.

### 1.2 Implementation

#### 1.2.1 New Files to Create

**`backend/services/telegram_service.py`**
```python
"""Telegram Bot Service for Pipeline Monitoring Alerts"""
import asyncio
from typing import List, Optional, Set
from datetime import datetime
from telegram import Bot, Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import Application, CommandHandler, CallbackQueryHandler, ContextTypes

from models.alert import Alert, AlertSeverity, AlertStatus
from config.settings import settings
from config.logging_config import get_logger

logger = get_logger(__name__)


class TelegramService:
    """Service for sending alerts via Telegram Bot"""
    
    def __init__(self):
        self.bot: Optional[Bot] = None
        self.application: Optional[Application] = None
        self.subscribed_users: Set[int] = set()
        self.alert_filters: dict[int, List[AlertSeverity]] = {}
        self._lock = asyncio.Lock()
    
    async def start(self, bot_token: str):
        """Initialize and start the Telegram bot"""
        self.application = Application.builder().token(bot_token).build()
        self.bot = self.application.bot
        
        # Register handlers
        self.application.add_handler(CommandHandler("start", self._cmd_start))
        self.application.add_handler(CommandHandler("subscribe", self._cmd_subscribe))
        self.application.add_handler(CommandHandler("unsubscribe", self._cmd_unsubscribe))
        self.application.add_handler(CommandHandler("status", self._cmd_status))
        self.application.add_handler(CommandHandler("help", self._cmd_help))
        self.application.add_handler(CallbackQueryHandler(self._handle_acknowledge, pattern="^ack_"))
        
        await self.application.initialize()
        await self.application.start()
        await self.application.updater.start_polling()
        logger.info("Telegram bot started")
    
    async def stop(self):
        """Stop the Telegram bot"""
        if self.application:
            await self.application.updater.stop()
            await self.application.stop()
            await self.application.shutdown()
    
    async def send_alert(self, alert: Alert):
        """Send alert notification to subscribed users"""
        if not self.bot:
            return
        
        message = self._format_alert_message(alert)
        keyboard = [[InlineKeyboardButton("✅ Acknowledge", callback_data=f"ack_{alert.id}")]]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        async with self._lock:
            for user_id in self.subscribed_users:
                user_filters = self.alert_filters.get(user_id, [AlertSeverity.CRITICAL, AlertSeverity.HIGH])
                if alert.severity in user_filters:
                    try:
                        await self.bot.send_message(
                            chat_id=user_id,
                            text=message,
                            reply_markup=reply_markup,
                            parse_mode='Markdown'
                        )
                    except Exception as e:
                        logger.error(f"Failed to send alert to {user_id}: {e}")
    
    def _format_alert_message(self, alert: Alert) -> str:
        severity_emojis = {
            AlertSeverity.CRITICAL: "🔴", AlertSeverity.HIGH: "🟠",
            AlertSeverity.MEDIUM: "🟡", AlertSeverity.LOW: "🔵", AlertSeverity.INFO: "⚪"
        }
        emoji = severity_emojis.get(alert.severity, "⚠️")
        
        return f"""
{emoji} *{alert.severity.upper()} ALERT* {emoji}

*{alert.title}*
{alert.description}

📍 Location: {alert.location or 'N/A'}
🆔 Alert ID: `{alert.id}`
📊 Type: {alert.type.value}
⏰ Time: {alert.created_at.strftime('%Y-%m-%d %H:%M:%S UTC')}
{f'📈 Value: {alert.value:.2f} {alert.unit or ""}' if alert.value else ''}
{f'🗺️ Coordinates: {alert.latitude:.6f}, {alert.longitude:.6f}' if alert.latitude and alert.longitude else ''}
"""
    
    async def _cmd_start(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        await update.message.reply_text(
            "🤖 *Pipeline Monitor Bot*\n\n"
            "I'll send you real-time alerts.\n\n"
            "Commands:\n"
            "/subscribe - Get alerts\n"
            "/unsubscribe - Stop alerts\n"
            "/status - System status\n"
            "/help - Show help",
            parse_mode='Markdown'
        )
    
    async def _cmd_subscribe(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        user_id = update.effective_user.id
        async with self._lock:
            self.subscribed_users.add(user_id)
            self.alert_filters[user_id] = [AlertSeverity.CRITICAL, AlertSeverity.HIGH]
        await update.message.reply_text("✅ Subscribed! You'll receive CRITICAL and HIGH alerts.")
    
    async def _cmd_unsubscribe(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        user_id = update.effective_user.id
        async with self._lock:
            self.subscribed_users.discard(user_id)
        await update.message.reply_text("❌ Unsubscribed from alerts.")
    
    async def _cmd_status(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        await update.message.reply_text(
            "📊 *System Status*\n\n"
            "🟢 Overall: Healthy\n"
            "🖥️ Sensors: 45 online\n"
            "⚠️ Active Alerts: 2 Critical\n"
            "🤖 AI Agents: 5 running",
            parse_mode='Markdown'
        )
    
    async def _cmd_help(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        await self._cmd_start(update, context)
    
    async def _handle_acknowledge(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        query = update.callback_query
        await query.answer()
        alert_id = query.data.replace("ack_", "")
        await query.edit_message_text(f"✅ Alert `{alert_id}` acknowledged!", parse_mode='Markdown')


telegram_service = TelegramService()
```

#### 1.2.2 Configuration (`.env`)
```bash
TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_BOT_ENABLED=true
```

#### 1.2.3 Integration with AlertService
Modify `backend/services/alert_service.py`:
```python
async def _notify_callbacks(self, alert: Alert):
    for callback in self._callbacks:
        try:
            if asyncio.iscoroutinefunction(callback):
                await callback(alert)
            else:
                callback(alert)
        except Exception as e:
            logger.error(f"Error in callback: {e}")
    
    # Telegram notification
    try:
        from services.telegram_service import telegram_service
        await telegram_service.send_alert(alert)
    except Exception as e:
        logger.error(f"Telegram error: {e}")
```

#### 1.2.4 Main.py Integration
```python
from services.telegram_service import telegram_service

@app.on_event("startup")
async def startup_event():
    if settings.TELEGRAM_BOT_ENABLED and settings.TELEGRAM_BOT_TOKEN:
        await telegram_service.start(settings.TELEGRAM_BOT_TOKEN)

@app.on_event("shutdown")
async def shutdown_event():
    if settings.TELEGRAM_BOT_ENABLED:
        await telegram_service.stop()
```

#### 1.2.5 API Endpoints
```python
@app.get("/api/telegram/status")
async def telegram_status():
    return {
        "enabled": settings.TELEGRAM_BOT_ENABLED,
        "connected": telegram_service.bot is not None,
        "subscribers": len(telegram_service.subscribed_users)
    }
```

### 1.3 Setup Steps

1. **Create Telegram Bot:**
   - Message @BotFather
   - Use `/newbot`
   - Save token

2. **Install:**
   ```bash
   pip install python-telegram-bot
   ```

3. **Configure:**
   ```bash
   echo "TELEGRAM_BOT_TOKEN=your_token" >> backend/.env
   echo "TELEGRAM_BOT_ENABLED=true" >> backend/.env
   ```

---

## Feature 2: Google Maps Integration

### 2.1 Sample Coordinates (Sri Lanka)

| Location | Latitude | Longitude | Description |
|----------|----------|-----------|-------------|
| Colombo Port | 6.9271° N | 79.8612° E | Pipeline Start |
| Peliyagoda | 6.9635° N | 79.8945° E | Pump Station 1 |
| Wattala | 6.9901° N | 79.8899° E | Flow Control |
| Katunayake | 7.1695° N | 79.8884° E | Pipeline End |

### 2.2 Backend Implementation

**`backend/services/map_service.py`**
```python
"""Map Data Service with Geographic Coordinates"""
from typing import List
from datetime import datetime
from models.pipeline import PipelineSegment
from config.logging_config import get_logger

logger = get_logger(__name__)

SAMPLE_SEGMENTS = [
    {
        "name": "Segment A - Port to Peliyagoda",
        "start_km": 0.0, "end_km": 4.2, "length_km": 4.2,
        "start_lat": 6.9271, "start_lng": 79.8612,
        "end_lat": 6.9635, "end_lng": 79.8945,
        "diameter_mm": 914.0, "material": "Steel X65",
        "max_pressure_bar": 100.0, "status": "healthy"
    },
    {
        "name": "Segment B - Peliyagoda to Wattala",
        "start_km": 4.2, "end_km": 7.8, "length_km": 3.6,
        "start_lat": 6.9635, "start_lng": 79.8945,
        "end_lat": 6.9901, "end_lng": 79.8899,
        "diameter_mm": 914.0, "material": "Steel X65",
        "max_pressure_bar": 100.0, "status": "healthy"
    },
    {
        "name": "Segment C - Wattala to Katunayake",
        "start_km": 7.8, "end_km": 28.5, "length_km": 20.7,
        "start_lat": 6.9901, "start_lng": 79.8899,
        "end_lat": 7.1695, "end_lng": 79.8884,
        "diameter_mm": 914.0, "material": "Steel X65",
        "max_pressure_bar": 100.0, "status": "warning"
    }
]

class MapService:
    def __init__(self):
        self.segments: List[PipelineSegment] = []
        self._initialized = False
    
    async def initialize(self):
        if self._initialized:
            return
        
        for data in SAMPLE_SEGMENTS:
            segment = PipelineSegment(
                name=data["name"],
                start_kilometer=data["start_km"],
                end_kilometer=data["end_km"],
                length_km=data["length_km"],
                start_latitude=data["start_lat"],
                start_longitude=data["start_lng"],
                end_latitude=data["end_lat"],
                end_longitude=data["end_lng"],
                diameter_mm=data["diameter_mm"],
                material=data["material"],
                max_operating_pressure_bar=data["max_pressure_bar"],
                status=data["status"],
                installation_date=datetime(2020, 1, 15)
            )
            self.segments.append(segment)
        
        self._initialized = True
        logger.info(f"Map service initialized with {len(self.segments)} segments")
    
    async def get_segments_geojson(self):
        return {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {
                        "id": seg.id,
                        "name": seg.name,
                        "status": seg.status.value,
                        "length_km": seg.length_km
                    },
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [
                            [seg.start_longitude, seg.start_latitude],
                            [seg.end_longitude, seg.end_latitude]
                        ]
                    }
                }
                for seg in self.segments
            ]
        }
    
    def get_center_coordinates(self):
        return {"lat": 6.98, "lng": 79.88}

map_service = MapService()
```

### 2.3 API Endpoints
```python
@app.on_event("startup")
async def startup_map():
    await map_service.initialize()

@app.get("/api/map/segments/geojson")
async def get_segments_geojson():
    return await map_service.get_segments_geojson()

@app.get("/api/map/coordinates")
async def get_coordinates():
    return {
        "center": map_service.get_center_coordinates(),
        "zoom": 11,
        "segments": [
            {"name": s.name, "start": {"lat": s.start_latitude, "lng": s.start_longitude},
             "end": {"lat": s.end_latitude, "lng": s.end_longitude}, "status": s.status.value}
            for s in map_service.segments
        ]
    }
```

### 2.4 Frontend Implementation

**Install:**
```bash
cd frontend
npm install @react-google-maps/api
```

**`frontend/src/components/GoogleMap.tsx`**
```typescript
import { useEffect, useState, useCallback } from 'react';
import { GoogleMap, useJsApiLoader, Polyline, Marker, InfoWindow } from '@react-google-maps/api';
import { cn } from '@/lib/utils';

const containerStyle = {
  width: '100%',
  height: '100%'
};

const mapOptions = {
  mapTypeId: 'satellite',
  streetViewControl: false,
  mapTypeControl: true,
  fullscreenControl: true,
  zoomControl: true
};

interface Segment {
  id: string;
  name: string;
  start: { lat: number; lng: number };
  end: { lat: number; lng: number };
  status: 'healthy' | 'warning' | 'critical';
  length_km: number;
}

interface MapData {
  center: { lat: number; lng: number };
  zoom: number;
  segments: Segment[];
}

export function PipelineGoogleMap() {
  const [mapData, setMapData] = useState<MapData | null>(null);
  const [selectedSegment, setSelectedSegment] = useState<Segment | null>(null);
  
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '',
  });
  
  useEffect(() => {
    fetch('/api/map/coordinates')
      .then(r => r.json())
      .then(setMapData);
  }, []);
  
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return '#22c55e';
      case 'warning': return '#f59e0b';
      case 'critical': return '#ef4444';
      default: return '#64748b';
    }
  };
  
  const onLoad = useCallback((map: google.maps.Map) => {
    if (mapData) {
      map.setCenter(mapData.center);
      map.setZoom(mapData.zoom);
    }
  }, [mapData]);
  
  if (!isLoaded || !mapData) return (
    <div className="flex items-center justify-center h-full bg-surface-900">
      <div className="text-surface-500">Loading map...</div>
    </div>
  );
  
  return (
    <div className="relative w-full h-full">
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={mapData.center}
        zoom={mapData.zoom}
        options={mapOptions}
        onLoad={onLoad}
      >
        {mapData.segments.map((segment) => (
          <Polyline
            key={segment.id}
            path={[segment.start, segment.end]}
            options={{
              strokeColor: getStatusColor(segment.status),
              strokeWeight: 6,
              strokeOpacity: 0.8,
              clickable: true
            }}
            onClick={() => setSelectedSegment(segment)}
          />
        ))}
        
        {mapData.segments.map((segment) => (
          <Marker
            key={`start-${segment.id}`}
            position={segment.start}
            icon={{
              path: google.maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: getStatusColor(segment.status),
              fillOpacity: 1,
              strokeWeight: 2,
              strokeColor: '#fff'
            }}
            onClick={() => setSelectedSegment(segment)}
          />
        ))}
        
        {selectedSegment && (
          <InfoWindow
            position={{
              lat: (selectedSegment.start.lat + selectedSegment.end.lat) / 2,
              lng: (selectedSegment.start.lng + selectedSegment.end.lng) / 2
            }}
            onCloseClick={() => setSelectedSegment(null)}
          >
            <div className="p-2">
              <h3 className="font-bold">{selectedSegment.name}</h3>
              <p className="text-sm">Length: {selectedSegment.length_km} km</p>
              <p className="text-sm capitalize">Status: {selectedSegment.status}</p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
      
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/90 p-4 rounded-lg shadow-lg">
        <h4 className="font-bold mb-2">Pipeline Status</h4>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-green-500"></span>
            <span>Healthy</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-yellow-500"></span>
            <span>Warning</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500"></span>
            <span>Critical</span>
          </div>
        </div>
      </div>
    </div>
  );
}
```

### 2.5 Environment Variables

**`frontend/.env`:**
```bash
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

---

## Implementation Roadmap

### Phase 1: Telegram Bot (Day 1-2)
1. Create `telegram_service.py`
2. Add environment variables
3. Integrate with AlertService
4. Test bot commands

### Phase 2: Google Maps Backend (Day 2-3)
1. Create `map_service.py` with sample coordinates
2. Add GeoJSON endpoints
3. Test API responses

### Phase 3: Google Maps Frontend (Day 3-4)
1. Install `@react-google-maps/api`
2. Create `GoogleMap.tsx` component
3. Add API key configuration
4. Replace SVG map in Dashboard

### Phase 4: Integration & Testing (Day 4-5)
1. Test alert notifications
2. Verify map displays correctly
3. Add sensor markers to map
4. Final testing

---

## API Summary

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/telegram/status` | GET | Bot status |
| `/api/map/segments/geojson` | GET | Pipeline GeoJSON |
| `/api/map/coordinates` | GET | Sample coordinates |
| `/api/map/sensors/geojson` | GET | Sensors GeoJSON |

---

## Dependencies to Install

**Backend:**
```bash
pip install python-telegram-bot
```

**Frontend:**
```bash
npm install @react-google-maps/api
```

---

*End of Specification*
