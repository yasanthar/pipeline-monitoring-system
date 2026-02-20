# Pipeline Monitoring System - Frontend

A comprehensive Oil & Gas Pipeline Monitoring Frontend built with React, TypeScript, Vite, and Tailwind CSS.

## 🚀 Features

- **Real-time Dashboard** - Live sensor data updates every 3 seconds
- **Interactive Pipeline Map** - SVG-based schematic with clickable segments
- **AI Agent Monitoring** - Status tracking for 5 specialized AI agents
- **Alert Management** - Filter, acknowledge, and resolve alerts
- **Digital Twin** - Health scoring, failure prediction, optimization
- **Responsive Design** - Mobile-friendly dark industrial theme

## 📁 Project Structure

```
pipeline-monitoring-system/frontend/
├── src/
│   ├── components/        # React components
│   ├── data/             # Mock data generators
│   ├── hooks/            # Custom React hooks
│   ├── lib/              # Utility functions
│   ├── types/            # TypeScript types
│   ├── App.tsx           # Main app component
│   ├── main.tsx          # Entry point
│   └── index.css         # Global styles
├── index.html            # HTML template
├── package.json          # Dependencies
├── tailwind.config.js    # Tailwind configuration
├── tsconfig.json         # TypeScript config
└── vite.config.ts        # Vite config
```

## 🛠️ Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

```bash
cd pipeline-monitoring-system/frontend
npm install
```

### Development

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

### Build for Production

```bash
npm run build
```

## 🎨 Design System

### Colors
- **Healthy/Success**: `#22c55e` (green-500)
- **Warning**: `#eab308` (yellow-500)
- **Critical/Error**: `#ef4444` (red-500)
- **Background**: `#0a1929` (industrial-950)
- **Card**: `#102a43` (industrial-900)

### Typography
- **Primary**: Inter (sans-serif)
- **Monospace**: JetBrains Mono (data display)

## 📊 Features Detail

### Dashboard Navigation
- Sidebar with 6 views: Overview, Pipelines, Sensors, Alerts, Digital Twin, Analytics
- Top status indicators: Connection, Server, Security
- Live data throughput display

### Pipeline Map
- 7 pipeline segments with color-coded status
- 40 sensor markers with hover tooltips
- Click segments for detailed info panel
- Flow direction indicators

### Metrics Panel
- Flow Rate, Pressure, Temperature with sparklines
- Leak Detection status
- Min/Avg/Max statistics

### Alerts Panel
- CRITICAL/HIGH/MEDIUM/LOW severity filters
- Acknowledge and Resolve actions
- Real-time alert counts

### AI Agents (5)
1. **Leak Detection Agent** - Pressure & acoustic monitoring
2. **Anomaly Detection Agent** - ML pattern recognition
3. **Predictive Maintenance Agent** - Failure forecasting
4. **Response Coordination Agent** - Incident automation
5. **Digital Twin Agent** - Simulation & optimization

### Digital Twin
- Health Score gauge (0-100)
- 72-hour prediction horizon
- Predicted failures list
- Optimization suggestions with savings estimates

## 🔧 Tech Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **Recharts** - Data visualization
- **Lucide React** - Icons
- **React Router** - Navigation

## 📱 Responsive Breakpoints

- Mobile: < 640px
- Tablet: 640px - 1024px
- Desktop: > 1024px

## 🔄 Real-time Simulation

The app simulates real-time data updates:
- Sensor values update every 3 seconds
- Metric sparklines animate continuously
- Agent timestamps refresh automatically

## 📝 License

MIT
