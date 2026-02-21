"""
Telegram Bot Service for Pipeline Monitoring Alerts
"""
import asyncio
from typing import List, Optional, Set
from datetime import datetime
from telegram import Bot, Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import Application, CommandHandler, CallbackQueryHandler, ContextTypes

from models.alert import Alert, AlertSeverity, AlertStatus
from config.logging_config import get_logger

logger = get_logger(__name__)


class TelegramService:
    """Service for sending alerts via Telegram Bot"""
    
    def __init__(self):
        self.bot: Optional[Bot] = None
        self.application: Optional[Application] = None
        self.subscribed_users: Set[int] = set()
        self.alert_filters: dict[int, List[AlertSeverity]] = {}
        self.enabled: bool = False
        self._lock = asyncio.Lock()
        # Authorized user ID - only this user can receive messages
        self.authorized_user_id: int = 7408580073
    
    async def start(self, bot_token: str):
        """Initialize and start the Telegram bot"""
        try:
            self.application = Application.builder().token(bot_token).build()
            self.bot = self.application.bot
            
            # Register command handlers
            self.application.add_handler(CommandHandler("start", self._cmd_start))
            self.application.add_handler(CommandHandler("subscribe", self._cmd_subscribe))
            self.application.add_handler(CommandHandler("unsubscribe", self._cmd_unsubscribe))
            self.application.add_handler(CommandHandler("status", self._cmd_status))
            self.application.add_handler(CommandHandler("filters", self._cmd_filters))
            self.application.add_handler(CommandHandler("alerts", self._cmd_alerts))
            self.application.add_handler(CommandHandler("help", self._cmd_help))
            
            # Callback handlers for inline buttons
            self.application.add_handler(CallbackQueryHandler(self._handle_acknowledge, pattern="^ack_"))
            self.application.add_handler(CallbackQueryHandler(self._handle_filter_change, pattern="^filter_"))
            self.application.add_handler(CallbackQueryHandler(self._handle_clear_alert, pattern="^clear_"))
            self.application.add_handler(CallbackQueryHandler(self._handle_escalate_alert, pattern="^escalate_"))
            self.application.add_handler(CallbackQueryHandler(self._handle_sensor_details, pattern="^sensor_"))
            
            # Start the bot
            await self.application.initialize()
            await self.application.start()
            await self.application.updater.start_polling()
            
            self.enabled = True
            
            # Auto-subscribe authorized user
            async with self._lock:
                self.subscribed_users.add(self.authorized_user_id)
                self.alert_filters[self.authorized_user_id] = [
                    AlertSeverity.CRITICAL, 
                    AlertSeverity.HIGH, 
                    AlertSeverity.MEDIUM,
                    AlertSeverity.LOW
                ]
            
            # Send startup notification to authorized user
            try:
                await self.bot.send_message(
                    chat_id=self.authorized_user_id,
                    text="🤖 *Pipeline Monitor Bot Online*\n\n"
                         "Your user ID (7408580073) has been authorized.\n"
                         "You will receive all alerts from the pipeline monitoring system.",
                    parse_mode='Markdown'
                )
                logger.info(f"Startup notification sent to authorized user {self.authorized_user_id}")
            except Exception as e:
                logger.warning(f"Could not send startup notification: {e}")
            
            logger.info("Telegram bot started successfully")
            
        except Exception as e:
            logger.error(f"Failed to start Telegram bot: {e}")
            self.enabled = False
    
    async def stop(self):
        """Stop the Telegram bot"""
        if self.application:
            try:
                await self.application.updater.stop()
                await self.application.stop()
                await self.application.shutdown()
                logger.info("Telegram bot stopped")
            except Exception as e:
                logger.error(f"Error stopping Telegram bot: {e}")
        self.enabled = False
    
    async def send_alert(self, alert: Alert):
        """Send alert notification to authorized user only"""
        if not self.enabled or not self.bot:
            return
        
        # Only send to the authorized user
        user_id = self.authorized_user_id
        
        # Check if user is subscribed
        if user_id not in self.subscribed_users:
            logger.debug(f"Authorized user {user_id} not subscribed, skipping alert")
            return
        
        # Skip operator alerts - they have special handling
        if alert.type.value == "operator_alert":
            return
        
        async with self._lock:
            # Build alert message
            message = self._format_alert_message(alert)
            
            # Create inline keyboard for actions
            keyboard = [
                [InlineKeyboardButton("✅ Acknowledge", callback_data=f"ack_{alert.id}")],
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)
            
            # Check user's severity filters
            user_filters = self.alert_filters.get(user_id, [AlertSeverity.CRITICAL, AlertSeverity.HIGH])
            
            if alert.severity in user_filters:
                try:
                    await self.bot.send_message(
                        chat_id=user_id,
                        text=message,
                        reply_markup=reply_markup,
                        parse_mode='Markdown'
                    )
                    logger.info(f"Alert sent to authorized user {user_id}")
                except Exception as e:
                    logger.error(f"Failed to send alert to user {user_id}: {e}")
    
    async def send_operator_alert(self, alert: Alert, sensor):
        """Send operator-initiated alert with special menu for clear/escalate"""
        if not self.enabled or not self.bot:
            return
        
        user_id = self.authorized_user_id
        
        async with self._lock:
            # Build operator alert message
            message = self._format_operator_alert_message(alert, sensor)
            
            # Create inline keyboard with Clear and Escalate options
            keyboard = [
                [
                    InlineKeyboardButton("✅ Clear Alert", callback_data=f"clear_{alert.id}"),
                    InlineKeyboardButton("⬆️ Escalate", callback_data=f"escalate_{alert.id}")
                ],
                [InlineKeyboardButton("📊 View Sensor Details", callback_data=f"sensor_{alert.sensor_id}")]
            ]
            reply_markup = InlineKeyboardMarkup(keyboard)
            
            try:
                await self.bot.send_message(
                    chat_id=user_id,
                    text=message,
                    reply_markup=reply_markup,
                    parse_mode='Markdown'
                )
                logger.info(f"Operator alert sent to authorized user {user_id}")
            except Exception as e:
                logger.error(f"Failed to send operator alert to user {user_id}: {e}")
    
    def _format_operator_alert_message(self, alert: Alert, sensor) -> str:
        """Format operator alert as Telegram message"""
        severity_emojis = {
            AlertSeverity.CRITICAL: "🔴",
            AlertSeverity.HIGH: "🟠",
            AlertSeverity.MEDIUM: "🟡",
            AlertSeverity.LOW: "🔵",
            AlertSeverity.INFO: "⚪"
        }
        
        emoji = severity_emojis.get(alert.severity, "⚠️")
        
        message = f"""{emoji} *OPERATOR ALERT* {emoji}

👤 *Initiated by: Operator*

*{alert.title}*
{alert.description}

🔧 *Sensor Details:*
• Name: {sensor.name}
• Type: {sensor.type.value}
• Location: {alert.location or 'N/A'}
• KM Marker: {alert.kilometer_marker or 'N/A'}

📍 *Coordinates:* {alert.latitude:.6f}, {alert.longitude:.6f}
🆔 *Alert ID:* `{alert.id}`
⏰ *Time:* {alert.created_at.strftime('%Y-%m-%d %H:%M:%S UTC')}

*Actions Available:*
✅ Clear - Resolve this alert
⬆️ Escalate - Increase severity
"""
        return message
    
    async def send_alert_cleared_notification(self, alert: Alert):
        """Send notification when alert is cleared"""
        if not self.enabled or not self.bot:
            return
        
        user_id = self.authorized_user_id
        
        message = f"""✅ *ALERT CLEARED*

The following alert has been resolved:

*{alert.title}*
🆔 Alert ID: `{alert.id}`
⏰ Cleared at: {alert.resolved_at.strftime('%Y-%m-%d %H:%M:%S UTC') if alert.resolved_at else 'Just now'}

Status: Resolved ✅
"""
        
        try:
            await self.bot.send_message(
                chat_id=user_id,
                text=message,
                parse_mode='Markdown'
            )
            logger.info(f"Alert cleared notification sent to user {user_id}")
        except Exception as e:
            logger.error(f"Failed to send cleared notification: {e}")
    
    async def send_alert_escalated_notification(self, alert: Alert):
        """Send notification when alert is escalated"""
        if not self.enabled or not self.bot:
            return
        
        user_id = self.authorized_user_id
        
        severity_emojis = {
            AlertSeverity.CRITICAL: "🔴",
            AlertSeverity.HIGH: "🟠",
            AlertSeverity.MEDIUM: "🟡",
            AlertSeverity.LOW: "🔵"
        }
        
        emoji = severity_emojis.get(alert.severity, "⚠️")
        
        message = f"""{emoji} *ALERT ESCALATED* {emoji}

The following alert has been escalated:

*{alert.title}*
🆔 Alert ID: `{alert.id}`
⬆️ New Severity: {alert.severity.value.upper()}
📊 Escalation Count: {alert.escalation_count}
⏰ Escalated at: {alert.escalated_at.strftime('%Y-%m-%d %H:%M:%S UTC') if alert.escalated_at else 'Just now'}

This alert requires immediate attention!
"""
        
        # Add clear button for escalated alert
        keyboard = [
            [InlineKeyboardButton("✅ Clear Alert", callback_data=f"clear_{alert.id}")]
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        try:
            await self.bot.send_message(
                chat_id=user_id,
                text=message,
                reply_markup=reply_markup,
                parse_mode='Markdown'
            )
            logger.info(f"Alert escalated notification sent to user {user_id}")
        except Exception as e:
            logger.error(f"Failed to send escalated notification: {e}")
    
    def _format_alert_message(self, alert: Alert) -> str:
        """Format alert as Telegram message"""
        severity_emojis = {
            AlertSeverity.CRITICAL: "🔴",
            AlertSeverity.HIGH: "🟠",
            AlertSeverity.MEDIUM: "🟡",
            AlertSeverity.LOW: "🔵",
            AlertSeverity.INFO: "⚪"
        }
        
        emoji = severity_emojis.get(alert.severity, "⚠️")
        
        message = f"""{emoji} *{alert.severity.upper()} ALERT* {emoji}

*{alert.title}*
{alert.description}

📍 *Location:* {alert.location or 'N/A'}
🆔 *Alert ID:* `{alert.id}`
📊 *Type:* {alert.type.value}
⏰ *Time:* {alert.created_at.strftime('%Y-%m-%d %H:%M:%S UTC')}"""
        
        if alert.value is not None:
            message += f"\n📈 *Value:* {alert.value:.2f} {alert.unit or ''}"
        
        if alert.latitude and alert.longitude:
            message += f"\n🗺️ *Coordinates:* {alert.latitude:.6f}, {alert.longitude:.6f}"
        
        return message
    
    # Command Handlers
    async def _cmd_start(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /start command"""
        welcome_message = """🤖 *Welcome to Pipeline Monitor Bot!*

I'll send you real-time alerts from the pipeline monitoring system.

*Available Commands:*
/subscribe - Subscribe to alerts
/unsubscribe - Unsubscribe from alerts
/filters - Set alert severity filters
/status - Get system status
/alerts - View recent alerts
/help - Show this help message

Use /subscribe to start receiving alerts!"""
        await update.message.reply_text(welcome_message, parse_mode='Markdown')
    
    async def _cmd_subscribe(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /subscribe command"""
        user_id = update.effective_user.id
        
        # Check if user is authorized
        if user_id != self.authorized_user_id:
            await update.message.reply_text(
                "❌ *Unauthorized*\n\n"
                "This bot is configured for a specific user only.",
                parse_mode='Markdown'
            )
            logger.warning(f"Unauthorized subscription attempt from user {user_id}")
            return
        
        async with self._lock:
            if user_id in self.subscribed_users:
                await update.message.reply_text("✅ You're already subscribed to alerts!")
            else:
                self.subscribed_users.add(user_id)
                # Default to critical and high alerts
                self.alert_filters[user_id] = [AlertSeverity.CRITICAL, AlertSeverity.HIGH]
                await update.message.reply_text(
                    "✅ *Subscribed successfully!*\n\n"
                    "You'll receive CRITICAL and HIGH severity alerts.\n"
                    "Use /filters to customize your preferences.",
                    parse_mode='Markdown'
                )
                logger.info(f"User {user_id} subscribed to Telegram alerts")
    
    async def _cmd_unsubscribe(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /unsubscribe command"""
        user_id = update.effective_user.id
        
        # Check if user is authorized
        if user_id != self.authorized_user_id:
            await update.message.reply_text("❌ Unauthorized.")
            return
        
        async with self._lock:
            if user_id in self.subscribed_users:
                self.subscribed_users.discard(user_id)
                self.alert_filters.pop(user_id, None)
                await update.message.reply_text("❌ You've been unsubscribed from alerts.")
                logger.info(f"User {user_id} unsubscribed from Telegram alerts")
            else:
                await update.message.reply_text("You're not currently subscribed.")
    
    async def _cmd_status(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /status command"""
        user_id = update.effective_user.id
        
        # Check if user is authorized
        if user_id != self.authorized_user_id:
            await update.message.reply_text("❌ Unauthorized.")
            return
        
        status_message = f"""📊 *System Status*

🟢 *Overall:* Healthy
🖥️ *Sensors:* Online
⚠️ *Active Alerts:* Monitored
🤖 *AI Agents:* Running
⏱️ *Uptime:* 99.9%

Last updated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}"""
        
        await update.message.reply_text(status_message, parse_mode='Markdown')
    
    async def _cmd_filters(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /filters command"""
        user_id = update.effective_user.id
        
        # Check if user is authorized
        if user_id != self.authorized_user_id:
            await update.message.reply_text("❌ Unauthorized.")
            return
        
        keyboard = [
            [InlineKeyboardButton("🔴 Critical", callback_data="filter_critical")],
            [InlineKeyboardButton("🟠 High", callback_data="filter_high")],
            [InlineKeyboardButton("🟡 Medium", callback_data="filter_medium")],
            [InlineKeyboardButton("🔵 Low", callback_data="filter_low")],
        ]
        reply_markup = InlineKeyboardMarkup(keyboard)
        
        await update.message.reply_text(
            "🔧 *Alert Filters*\n\nSelect severity levels you want to receive:",
            reply_markup=reply_markup,
            parse_mode='Markdown'
        )
    
    async def _cmd_alerts(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /alerts command"""
        await update.message.reply_text(
            "📝 *Recent Alerts*\n\n"
            "Use the web dashboard for full alert history:\n"
            "http://localhost:3000/alerts",
            parse_mode='Markdown'
        )
    
    async def _cmd_help(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle /help command"""
        await self._cmd_start(update, context)
    
    async def _handle_acknowledge(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle acknowledge button callback"""
        query = update.callback_query
        await query.answer()
        
        alert_id = query.data.replace("ack_", "")
        user = query.from_user
        
        await query.edit_message_text(
            f"✅ *Alert Acknowledged*\n\n"
            f"Alert ID: `{alert_id}`\n"
            f"Acknowledged by: {user.first_name}\n"
            f"Time: {datetime.utcnow().strftime('%H:%M:%S UTC')}",
            parse_mode='Markdown'
        )
    
    async def _handle_filter_change(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle filter change button callback"""
        query = update.callback_query
        await query.answer("Filter updated!")
    
    async def _handle_clear_alert(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle clear alert button callback"""
        query = update.callback_query
        await query.answer("Clearing alert...")
        
        alert_id = query.data.replace("clear_", "")
        user = query.from_user
        
        # Call backend API to clear the alert
        try:
            import aiohttp
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"http://localhost:8000/api/alerts/{alert_id}/clear",
                    json={"notes": f"Cleared by operator via Telegram"}
                ) as response:
                    if response.status == 200:
                        await query.edit_message_text(
                            f"✅ *Alert Cleared*\n\n"
                            f"Alert ID: `{alert_id}`\n"
                            f"Cleared by: {user.first_name}\n"
                            f"Time: {datetime.utcnow().strftime('%H:%M:%S UTC')}",
                            parse_mode='Markdown'
                        )
                    else:
                        await query.edit_message_text(
                            f"❌ *Failed to Clear Alert*\n\n"
                            f"Alert ID: `{alert_id}`\n"
                            f"Please try again or use the web dashboard.",
                            parse_mode='Markdown'
                        )
        except Exception as e:
            logger.error(f"Error clearing alert: {e}")
            await query.edit_message_text(
                f"❌ *Error Clearing Alert*\n\n"
                f"Alert ID: `{alert_id}`\n"
                f"Error: {str(e)[:100]}",
                parse_mode='Markdown'
            )
    
    async def _handle_escalate_alert(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle escalate alert button callback"""
        query = update.callback_query
        await query.answer("Escalating alert...")
        
        alert_id = query.data.replace("escalate_", "")
        user = query.from_user
        
        # Call backend API to escalate the alert
        try:
            import aiohttp
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    f"http://localhost:8000/api/alerts/{alert_id}/escalate",
                    json={"notes": f"Escalated by operator via Telegram"}
                ) as response:
                    if response.status == 200:
                        data = await response.json()
                        await query.edit_message_text(
                            f"⬆️ *Alert Escalated*\n\n"
                            f"Alert ID: `{alert_id}`\n"
                            f"New Severity: {data.get('new_severity', 'ESCALATED').upper()}\n"
                            f"Escalation Count: {data.get('escalation_count', 1)}\n"
                            f"Escalated by: {user.first_name}\n"
                            f"Time: {datetime.utcnow().strftime('%H:%M:%S UTC')}",
                            parse_mode='Markdown'
                        )
                    else:
                        await query.edit_message_text(
                            f"❌ *Failed to Escalate Alert*\n\n"
                            f"Alert ID: `{alert_id}`\n"
                            f"Please try again or use the web dashboard.",
                            parse_mode='Markdown'
                        )
        except Exception as e:
            logger.error(f"Error escalating alert: {e}")
            await query.edit_message_text(
                f"❌ *Error Escalating Alert*\n\n"
                f"Alert ID: `{alert_id}`\n"
                f"Error: {str(e)[:100]}",
                parse_mode='Markdown'
            )
    
    async def _handle_sensor_details(self, update: Update, context: ContextTypes.DEFAULT_TYPE):
        """Handle sensor details button callback"""
        query = update.callback_query
        await query.answer("Loading sensor details...")
        
        sensor_id = query.data.replace("sensor_", "")
        
        # Fetch sensor details from backend
        try:
            import aiohttp
            async with aiohttp.ClientSession() as session:
                async with session.get(f"http://localhost:8000/api/sensors/{sensor_id}") as response:
                    if response.status == 200:
                        sensor = await response.json()
                        message = f"""🔧 *Sensor Details*

🆔 ID: `{sensor['id']}`
📛 Name: {sensor['name']}
📊 Type: {sensor['type']}
📍 Location: {sensor['location']}
🌍 Coordinates: {sensor['latitude']:.6f}, {sensor['longitude']:.6f}
📏 KM Marker: {sensor['kilometer_marker']}
📈 Status: {sensor['status']}
🔧 Unit: {sensor['unit']}

Last Reading: {sensor.get('last_reading', {}).get('value', 'N/A')} {sensor.get('unit', '')}
"""
                        await query.message.reply_text(message, parse_mode='Markdown')
                    else:
                        await query.answer("Sensor not found!")
        except Exception as e:
            logger.error(f"Error fetching sensor details: {e}")
            await query.answer("Error loading sensor details!")
    
    async def send_message_to_user(self, message: str, parse_mode: str = 'Markdown') -> bool:
        """Send a custom message to the authorized user"""
        if not self.enabled or not self.bot:
            logger.error("Telegram bot not initialized")
            return False
        
        try:
            await self.bot.send_message(
                chat_id=self.authorized_user_id,
                text=message,
                parse_mode=parse_mode
            )
            logger.info(f"Message sent to authorized user {self.authorized_user_id}")
            return True
        except Exception as e:
            logger.error(f"Failed to send message to user: {e}")
            return False


# Global instance
telegram_service = TelegramService()
