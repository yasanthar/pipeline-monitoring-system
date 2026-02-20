# Pipeline Monitoring System

A comprehensive, AI-powered Oil & Gas pipeline monitoring backend built with Python, FastAPI, and WebSockets. The system features 5 concurrent AI agents that analyze sensor data in real-time, detect anomalies, predict maintenance needs, and coordinate emergency responses.

## Features

### 🤖 AI Agents (5 Concurrent Agents)
1. **Leak Detection Agent** - Detects pipeline leaks using multi-sensor fusion (pressure, flow, acoustic, gas)
2. **Anomaly Detection Agent** - Identifies operational anomalies, pattern deviations, and sensor malfunctions
3. **Predictive Maintenance Agent** - Predicts equipment failures and optimizes maintenance schedules
4. **Response Coordination Agent** - Orchestrates emergency response and manages incident lifecycle
5. **Digital Twin Agent** - Maintains real-time pipeline simulation model for predictive analysis

### 📊 Real-Time Monitoring
- WebSocket streaming of sensor data
- 50+ simulated sensors (pressure, flow, temperature, acoustic, gas)
- Real-time alert notifications
- Live pipeline health dashboard

### 🔔 Intelligent Alert System
- 5 severity levels: CRITICAL, HIGH, MEDIUM, LOW, INFO
- Auto-escalation for unacknowledged alerts
- Multi-channel notifications
- Alert acknowledgment and resolution tracking

### 📈 Data Simulation
- Realistic sensor data generation every 1-5 seconds
- Random leak and anomaly injection for testing
- Configurable simulation parameters

## Tech Stack

- **Python 3.9+**
- **FastAPI** - Modern, fast web framework
- **WebSockets** - Real-time bidirectional communication
- **asyncio** - Concurrent agent execution
- **Pydantic** - Data validation and settings management
- **NumPy/Pandas** - Numerical computations
- **structlog** - Structured logging

## Project Structure

```
pipeline-monitoring-system/backend/
├── main.py                          # FastAPI application entry point
├── requirements.txt                 # Python dependencies
├── README.md                        # This file
│
├── agents/                          # AI Agent implementations
│   ├── base_agent.py               # Abstract base class for all agents
│   ├── leak_detection_agent.py     # Leak detection using multi-sensor fusion
│   ├── anomaly_detection_agent.py  # Anomaly and pattern detection
│   ├── predictive_maintenance_agent.py  # Predictive maintenance
│   ├── response_coordination_agent.py   # Emergency response coordination
│   └── digital_twin_agent.py       # Pipeline simulation model
│
├── models/                          # Data models (Pydantic)
│   ├── sensor.py                   # Sensor data models
│   ├── alert.py                    # Alert/notification models
│   ├── pipeline.py                 # Pipeline segment models
│   └── agent_status.py             # Agent health/status models
│
├── services/                        # Business logic services
│   ├── sensor_service.py           # Sensor data management
│   ├── alert_service.py            # Alert generation and management
│   ├── websocket_manager.py        # WebSocket connection handling
│   └── data_simulator.py           # Mock sensor data generation
│
└── config/                          # Configuration
    ├── settings.py                 # Application settings
    └── logging_config.py           # Structured logging setup
```

## Quick Start

### Prerequisites
- Python 3.9 or higher
- pip package manager

### Installation

1. **Create a virtual environment:**
```bash
cd pipeline-monitoring-system/backend
python -m venv venv

# On Windows:
venv\Scripts\activate

# On macOS/Linux:
source venv/bin/activate
```

2. **Install dependencies:**
```bash
pip install -r requirements.txt
```

### Running the Application

**Development mode with auto-reload:**
```bash
python main.py
```

**Production mode:**
```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

The API will be available at:
- REST API: http://localhost:8000
- API Documentation: http://localhost:8000/docs
- WebSocket: ws://localhost:8000/ws

## API Endpoints

### Sensors
- `GET /api/sensors` - List all sensors (filter by type/status)
- `GET /api/sensors/{id}` - Get sensor details
- `GET /api/sensors/{id}/readings` - Get recent readings
- `GET /api/sensors/{id}/summary` - Get sensor statistics
- `GET /api/sensors/stats/count` - Get sensor counts

### Alerts
- `GET /api/alerts` - List alerts (filter by status/severity/type)
- `GET /api/alerts/summary` - Get alert statistics
- `GET /api/alerts/{id}` - Get alert details
- `POST /api/alerts/{id}/acknowledge` - Acknowledge an alert
- `POST /api/alerts/{id}/resolve` - Resolve an alert

### Agents
- `GET /api/agents/status` - Get all agent statuses
- `GET /api/agents/{type}/status` - Get specific agent status
- `POST /api/agents/{type}/command` - Send command to agent

### Pipeline
- `GET /api/pipeline/health` - Get pipeline health score
- `GET /api/pipeline/flow` - Get current flow data

### Digital Twin
- `GET /api/digital-twin/status` - Get digital twin state
- `POST /api/digital-twin/what-if` - Run what-if scenario
- `GET /api/digital-twin/optimize` - Get optimization recommendations

### System
- `GET /api/system/status` - Get system status
- `POST /api/simulation/inject-event` - Inject test event

## WebSocket Protocol

Connect to `ws://localhost:8000/ws` for real-time updates.

### Client Messages
```json
// Subscribe to channel
{"action": "subscribe", "channel": "sensors"}

// Ping/Pong
{"action": "ping"}
```

### Server Messages
```json
// Sensor reading
{
  "type": "sensor_reading",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {...}
}

// Alert
{
  "type": "alert",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {...}
}

// Agent status
{
  "type": "agent_status",
  "timestamp": "2024-01-15T10:30:00Z",
  "data": {...}
}

// System message
{
  "type": "system_message",
  "level": "warning",
  "message": "..."
}
```

## Configuration

Environment variables (create `.env` file):

```env
# Server
HOST=0.0.0.0
PORT=8000
DEBUG=false

# Logging
LOG_LEVEL=INFO
LOG_FORMAT=json

# Database
DATABASE_URL=sqlite+aiosqlite:///./pipeline_monitoring.db

# Simulation
SIMULATION_ENABLED=true
SENSOR_READING_INTERVAL_MIN=1.0
SENSOR_READING_INTERVAL_MAX=5.0
ANOMALY_PROBABILITY=0.05
LEAK_PROBABILITY=0.01

# Alerting
ALERT_AUTO_ESCALATION_MINUTES=5
```

## Agent Commands

Send commands to agents via `POST /api/agents/{type}/command`:

### Leak Detection Agent
```json
{
  "command": "set_threshold",
  "params": {"type": "pressure", "value": 15.0}
}
```

### Anomaly Detection Agent
```json
{
  "command": "recalculate_baselines"
}
```

### Predictive Maintenance Agent
```json
{
  "command": "get_equipment_health",
  "params": {"sensor_id": "..."}
}
```

### Response Coordination Agent
```json
{
  "command": "get_incidents",
  "params": {"status": "active"}
}
```

### Digital Twin Agent
```json
{
  "command": "what_if",
  "params": {
    "name": "increased_flow",
    "changes": {"flow_rate": 7.5}
  }
}
```

## Testing

### Inject Test Events
```bash
# Inject a leak event
curl -X POST http://localhost:8000/api/simulation/inject-event \
  -H "Content-Type: application/json" \
  -d '{"type": "leak", "sensor_id": "optional-sensor-id"}'

# Inject an anomaly
curl -X POST http://localhost:8000/api/simulation/inject-event \
  -H "Content-Type: application/json" \
  -d '{"type": "anomaly"}'
```

### WebSocket Test (using wscat)
```bash
npm install -g wscat
wscat -c ws://localhost:8000/ws
```

## Architecture

### Concurrent Agent Execution
All 5 AI agents run concurrently using asyncio:
- Each agent processes data on its own interval
- Agents communicate via shared state
- Independent failure domains

### Data Flow
```
Data Simulator → Sensor Service → Agents → Alert Service
                                    ↓
                            WebSocket Manager → Clients
```

### Sensor Network
- 15 Pressure sensors along pipeline
- 12 Flow sensors at key points
- 10 Temperature sensors
- 8 Acoustic sensors for leak detection
- 10 Gas detection sensors

## Production Considerations

### Database
- SQLite is used for demo/development
- For production, migrate to PostgreSQL:
  ```
  DATABASE_URL=postgresql+asyncpg://user:pass@localhost/pipeline
  ```

### Security
- Add authentication (OAuth2/JWT)
- Implement rate limiting
- Use HTTPS/WSS in production
- Validate all inputs

### Scaling
- Run agents as separate services
- Use Redis for shared state
- Deploy with Docker/Kubernetes
- Use message queue for alert distribution

### Monitoring
- Add Prometheus metrics
- Implement health check endpoints
- Set up log aggregation
- Monitor agent performance

## License

MIT License - See LICENSE file for details

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## Support

For issues and feature requests, please use the GitHub issue tracker.

---

**Built with ❤️ for safer pipeline operations**
