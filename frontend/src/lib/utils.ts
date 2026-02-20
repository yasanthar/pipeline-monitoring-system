import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'healthy':
    case 'online':
    case 'completed':
      return 'text-status-healthy bg-status-healthy/10 border-status-healthy/20';
    case 'warning':
    case 'busy':
      return 'text-status-warning bg-status-warning/10 border-status-warning/20';
    case 'critical':
    case 'error':
    case 'offline':
      return 'text-status-critical bg-status-critical/10 border-status-critical/20';
    default:
      return 'text-gray-400 bg-gray-400/10 border-gray-400/20';
  }
}

export function getSeverityColor(severity: string): string {
  switch (severity) {
    case 'CRITICAL':
      return 'text-severity-critical bg-severity-critical/10 border-severity-critical/20';
    case 'HIGH':
      return 'text-severity-high bg-severity-high/10 border-severity-high/20';
    case 'MEDIUM':
      return 'text-severity-medium bg-severity-medium/10 border-severity-medium/20';
    case 'LOW':
      return 'text-severity-low bg-severity-low/10 border-severity-low/20';
    default:
      return 'text-gray-400 bg-gray-400/10 border-gray-400/20';
  }
}
