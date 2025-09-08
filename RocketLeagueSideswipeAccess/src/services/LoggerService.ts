/**
 * Logging service for debugging and monitoring
 * Provides structured logging with different levels and contexts
 */

import { ILogger } from '../types';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  message: string;
  context?: string;
  data?: any;
  error?: Error;
}

export class LoggerService implements ILogger {
  private logs: LogEntry[] = [];
  private maxLogs: number = 1000;
  private logLevel: LogLevel = 'info';
  private enableConsoleOutput: boolean = true;
  private enableFileOutput: boolean = false;

  constructor(options?: {
    maxLogs?: number;
    logLevel?: LogLevel;
    enableConsoleOutput?: boolean;
    enableFileOutput?: boolean;
  }) {
    if (options) {
      this.maxLogs = options.maxLogs ?? this.maxLogs;
      this.logLevel = options.logLevel ?? this.logLevel;
      this.enableConsoleOutput = options.enableConsoleOutput ?? this.enableConsoleOutput;
      this.enableFileOutput = options.enableFileOutput ?? this.enableFileOutput;
    }
  }

  /**
   * Set the minimum log level
   */
  setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  /**
   * Get the current log level
   */
  getLogLevel(): LogLevel {
    return this.logLevel;
  }

  /**
   * Enable or disable console output
   */
  setConsoleOutput(enabled: boolean): void {
    this.enableConsoleOutput = enabled;
  }

  /**
   * Enable or disable file output
   */
  setFileOutput(enabled: boolean): void {
    this.enableFileOutput = enabled;
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: string, data?: any): void {
    this.log('debug', message, context, data);
  }

  /**
   * Log an info message
   */
  info(message: string, context?: string, data?: any): void {
    this.log('info', message, context, data);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: string, data?: any): void {
    this.log('warn', message, context, data);
  }

  /**
   * Log an error message
   */
  error(message: string, error?: Error, context?: string, data?: any): void {
    this.log('error', message, context, data, error);
  }

  /**
   * Internal logging method
   */
  private log(level: LogLevel, message: string, context?: string, data?: any, error?: Error): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const logEntry: LogEntry = {
      timestamp: Date.now(),
      level,
      message,
      context,
      data,
      error,
    };

    // Add to internal log storage
    this.addLogEntry(logEntry);

    // Output to console if enabled
    if (this.enableConsoleOutput) {
      this.outputToConsole(logEntry);
    }

    // Output to file if enabled (would be implemented for production)
    if (this.enableFileOutput) {
      this.outputToFile(logEntry);
    }
  }

  /**
   * Check if a log level should be logged based on current settings
   */
  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    const currentLevelIndex = levels.indexOf(this.logLevel);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex >= currentLevelIndex;
  }

  /**
   * Add log entry to internal storage
   */
  private addLogEntry(entry: LogEntry): void {
    this.logs.push(entry);
    
    // Remove old logs if we exceed the maximum
    if (this.logs.length > this.maxLogs) {
      this.logs.splice(0, this.logs.length - this.maxLogs);
    }
  }

  /**
   * Output log entry to console
   */
  private outputToConsole(entry: LogEntry): void {
    const timestamp = new Date(entry.timestamp).toISOString();
    const contextStr = entry.context ? `[${entry.context}]` : '';
    const baseMessage = `${timestamp} ${entry.level.toUpperCase()} ${contextStr} ${entry.message}`;

    switch (entry.level) {
      case 'debug':
        console.debug(baseMessage, entry.data || '');
        break;
      case 'info':
        console.info(baseMessage, entry.data || '');
        break;
      case 'warn':
        console.warn(baseMessage, entry.data || '');
        break;
      case 'error':
        console.error(baseMessage, entry.error || entry.data || '');
        if (entry.error?.stack) {
          console.error(entry.error.stack);
        }
        break;
    }
  }

  /**
   * Output log entry to file (placeholder for future implementation)
   */
  private outputToFile(entry: LogEntry): void {
    // This would be implemented to write logs to a file
    // For React Native, this might use react-native-fs or similar
    // For now, this is a placeholder
  }

  /**
   * Get all log entries
   */
  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  /**
   * Get log entries filtered by level
   */
  getLogsByLevel(level: LogLevel): LogEntry[] {
    return this.logs.filter(log => log.level === level);
  }

  /**
   * Get log entries filtered by context
   */
  getLogsByContext(context: string): LogEntry[] {
    return this.logs.filter(log => log.context === context);
  }

  /**
   * Get recent log entries
   */
  getRecentLogs(count: number = 50): LogEntry[] {
    return this.logs.slice(-count);
  }

  /**
   * Clear all log entries
   */
  clearLogs(): void {
    this.logs = [];
  }

  /**
   * Get log statistics
   */
  getLogStats(): {
    total: number;
    debug: number;
    info: number;
    warn: number;
    error: number;
  } {
    const stats = {
      total: this.logs.length,
      debug: 0,
      info: 0,
      warn: 0,
      error: 0,
    };

    this.logs.forEach(log => {
      stats[log.level]++;
    });

    return stats;
  }

  /**
   * Export logs as JSON string
   */
  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  /**
   * Create a child logger with a specific context
   */
  createChildLogger(context: string): ILogger {
    return {
      debug: (message: string, ...args: any[]) => this.debug(message, context, args),
      info: (message: string, ...args: any[]) => this.info(message, context, args),
      warn: (message: string, ...args: any[]) => this.warn(message, context, args),
      error: (message: string, error?: Error, ...args: any[]) => this.error(message, error, context, args),
    };
  }
}

// Create a singleton instance
export const logger = new LoggerService({
  logLevel: __DEV__ ? 'debug' : 'info',
  enableConsoleOutput: true,
  enableFileOutput: false,
});

// Export convenience functions
export const createLogger = (context: string): ILogger => {
  return logger.createChildLogger(context);
};

export default logger;