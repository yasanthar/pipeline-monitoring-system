"""
Application settings and configuration
"""
from pydantic_settings import BaseSettings
from typing import List
import os


class Settings(BaseSettings):
    """Application configuration settings"""
    
    # Application
    APP_NAME: str = "Pipeline Monitoring System"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"
    
    # Server
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
        "*"  # Allow all for demo purposes
    ]
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite+aiosqlite:///./pipeline_monitoring.db"
    )
    
    # WebSocket
    WS_HEARTBEAT_INTERVAL: int = 30  # seconds
    WS_PING_INTERVAL: float = 20.0
    
    # Data Simulation
    SIMULATION_ENABLED: bool = True
    SENSOR_READING_INTERVAL_MIN: float = 1.0  # seconds
    SENSOR_READING_INTERVAL_MAX: float = 5.0  # seconds
    ANOMALY_PROBABILITY: float = 0.05  # 5% chance of anomaly
    LEAK_PROBABILITY: float = 0.01  # 1% chance of leak
    
    # Number of sensors to simulate
    NUM_PRESSURE_SENSORS: int = 15
    NUM_FLOW_SENSORS: int = 12
    NUM_TEMPERATURE_SENSORS: int = 10
    NUM_ACOUSTIC_SENSORS: int = 8
    NUM_GAS_SENSORS: int = 10
    
    # Alert Configuration
    ALERT_AUTO_ESCALATION_MINUTES: int = 5
    ALERT_RETENTION_DAYS: int = 90
    
    # Agent Configuration
    AGENT_PROCESSING_INTERVAL: float = 2.0  # seconds
    AGENT_HEALTH_CHECK_INTERVAL: float = 10.0  # seconds
    
    # Pipeline Configuration
    PIPELINE_TOTAL_LENGTH_KM: float = 500.0
    PIPELINE_SEGMENTS: int = 10
    PIPELINE_DIAMETER_MM: float = 914.0  # 36 inches
    PIPELINE_MAX_PRESSURE_BAR: float = 100.0
    
    # Digital Twin
    DIGITAL_TWIN_UPDATE_INTERVAL: float = 5.0  # seconds
    DIGITAL_TWIN_SIMULATION_SPEED: float = 1.0  # 1x real-time
    
    # Logging
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    LOG_FORMAT: str = "json"  # json or console
    
    # Telegram Bot Configuration
    TELEGRAM_BOT_TOKEN: str = os.getenv("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_BOT_ENABLED: bool = os.getenv("TELEGRAM_BOT_ENABLED", "false").lower() == "true"
    
    class Config:
        env_file = ".env"
        case_sensitive = True


# Global settings instance
settings = Settings()
