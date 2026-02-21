import { useState, useEffect } from 'react';
import { Bot, Send, Users, Settings, CheckCircle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TelegramStatus {
  enabled: boolean;
  connected: boolean;
  subscribers_count: number;
}

export function TelegramSettings() {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testUserId, setTestUserId] = useState('');
  const [testResult, setTestResult] = useState<{success: boolean; message: string} | null>(null);

  useEffect(() => {
    fetchTelegramStatus();
  }, []);

  const fetchTelegramStatus = async () => {
    try {
      const response = await fetch('/api/telegram/status');
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      console.error('Failed to fetch Telegram status:', error);
    } finally {
      setLoading(false);
    }
  };

  const sendTestMessage = async () => {
    if (!testUserId) return;
    
    setTestResult(null);
    try {
      const response = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          user_id: parseInt(testUserId),
          message: 'Test alert from Pipeline Monitoring System - your bot is working!' 
        })
      });
      
      if (response.ok) {
        setTestResult({ success: true, message: 'Test message sent successfully!' });
      } else {
        const error = await response.text();
        setTestResult({ success: false, message: error });
      }
    } catch (error) {
      setTestResult({ success: false, message: 'Failed to send test message' });
    }
  };

  if (loading) {
    return (
      <div className="card-industrial p-6">
        <div className="flex items-center justify-center h-40">
          <div className="w-8 h-8 border-4 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="card-industrial overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-surface-800">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-white text-lg">Telegram Bot</h3>
            <p className="text-sm text-surface-500">Real-time alert notifications</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Status Grid */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-surface-800/50 rounded-xl p-4 text-center border border-surface-700/50">
            <div className={cn(
              "w-3 h-3 rounded-full mx-auto mb-2",
              status?.enabled ? "bg-status-healthy animate-pulse" : "bg-surface-500"
            )} />
            <div className="text-xs text-surface-500 uppercase tracking-wider">Enabled</div>
            <div className="text-sm font-semibold text-white mt-1">
              {status?.enabled ? 'Yes' : 'No'}
            </div>
          </div>
          
          <div className="bg-surface-800/50 rounded-xl p-4 text-center border border-surface-700/50">
            <div className={cn(
              "w-3 h-3 rounded-full mx-auto mb-2",
              status?.connected ? "bg-status-healthy animate-pulse" : "bg-status-critical"
            )} />
            <div className="text-xs text-surface-500 uppercase tracking-wider">Connected</div>
            <div className="text-sm font-semibold text-white mt-1">
              {status?.connected ? 'Yes' : 'No'}
            </div>
          </div>
          
          <div className="bg-surface-800/50 rounded-xl p-4 text-center border border-surface-700/50">
            <Users className="w-5 h-5 text-accent-primary mx-auto mb-2" />
            <div className="text-xs text-surface-500 uppercase tracking-wider">Subscribers</div>
            <div className="text-lg font-mono font-bold text-white mt-1">
              {status?.subscribers_count || 0}
            </div>
          </div>
        </div>

        {/* Setup Instructions */}
        <div className="bg-surface-800/30 rounded-xl p-4 border border-surface-700/50">
          <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
            <Settings className="w-4 h-4 text-accent-primary" />
            How to Subscribe
          </h4>
          <ol className="text-sm text-surface-400 space-y-2 list-decimal list-inside">
            <li>Open Telegram and search for your bot</li>
            <li>Click <strong>Start</strong> or send <code className="bg-surface-700 px-1.5 py-0.5 rounded text-xs text-white">/start</code></li>
            <li>Send <code className="bg-surface-700 px-1.5 py-0.5 rounded text-xs text-white">/subscribe</code> to receive alerts</li>
            <li>Use <code className="bg-surface-700 px-1.5 py-0.5 rounded text-xs text-white">/filters</code> to customize severity levels</li>
          </ol>
        </div>

        {/* Available Commands */}
        <div className="bg-surface-800/30 rounded-xl p-4 border border-surface-700/50">
          <h4 className="text-sm font-semibold text-white mb-3">Bot Commands</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/start</code>
              <span className="text-surface-400">Start the bot</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/subscribe</code>
              <span className="text-surface-400">Get alerts</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/unsubscribe</code>
              <span className="text-surface-400">Stop alerts</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/status</code>
              <span className="text-surface-400">System status</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/filters</code>
              <span className="text-surface-400">Set filters</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="bg-surface-700 px-2 py-1 rounded text-accent-primary">/help</code>
              <span className="text-surface-400">Show help</span>
            </div>
          </div>
        </div>

        {/* Test Message */}
        {status?.enabled && status?.connected && (
          <div className="bg-surface-800/30 rounded-xl p-4 border border-surface-700/50">
            <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Send className="w-4 h-4 text-accent-primary" />
              Send Test Message
            </h4>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Your Telegram User ID"
                value={testUserId}
                onChange={(e) => setTestUserId(e.target.value)}
                className="flex-1 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-accent-primary"
              />
              <button
                onClick={sendTestMessage}
                disabled={!testUserId}
                className="px-4 py-2 bg-accent-primary hover:bg-accent-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
              >
                Send
              </button>
            </div>
            
            {testResult && (
              <div className={cn(
                "mt-3 p-3 rounded-lg flex items-center gap-2 text-sm",
                testResult.success ? "bg-status-healthy/10 text-status-healthy" : "bg-status-critical/10 text-status-critical"
              )}>
                {testResult.success ? (
                  <CheckCircle className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                {testResult.message}
              </div>
            )}
          </div>
        )}

        {/* Configuration Note */}
        <div className="text-xs text-surface-500 bg-surface-800/30 rounded-lg p-3 border border-surface-700/30">
          <strong className="text-surface-400">Note:</strong> Configure your Telegram bot token in the backend 
          <code className="bg-surface-700 px-1.5 py-0.5 rounded mx-1">.env</code> file:
          <code className="block mt-2 bg-surface-900 p-2 rounded text-accent-primary">
            TELEGRAM_BOT_TOKEN=your_bot_token_here<br />
            TELEGRAM_BOT_ENABLED=true
          </code>
        </div>
      </div>
    </div>
  );
}
