// frontend logging utility
class Logger {
  private logLevel: 'debug' | 'info' | 'warn' | 'error' = 'info';
  private logToFile: boolean = true;
  private logFileName: string = 'frontend.log';

  constructor() {
    // Check if logging should be enabled
    if (typeof window !== 'undefined' && window.localStorage) {
      const storedLogLevel = localStorage.getItem('logLevel');
      if (storedLogLevel && ['debug', 'info', 'warn', 'error'].includes(storedLogLevel)) {
        this.logLevel = storedLogLevel as any;
      }
    }
  }

  private shouldLog(level: 'debug' | 'info' | 'warn' | 'error'): boolean {
    const levels = { debug: 0, info: 1, warn: 2, error: 3 };
    return levels[level] >= levels[this.logLevel];
  }

  private formatMessage(level: string, message: string, ...args: any[]): string {
    const timestamp = new Date().toISOString();
    const formattedArgs = args.length > 0 ? ` ${JSON.stringify(args)}` : '';
    return `[${timestamp}] ${level}: ${message}${formattedArgs}`;
  }

  private writeToConsole(level: string, message: string, ...args: any[]): void {
    const formattedMessage = this.formatMessage(level, message, args);
    
    switch (level) {
      case 'error':
        console.error(formattedMessage);
        break;
      case 'warn':
        console.warn(formattedMessage);
        break;
      case 'debug':
        console.debug(formattedMessage);
        break;
      default:
        console.log(formattedMessage);
    }
  }

  private async writeToLog(message: string): Promise<void> {
    if (this.logToFile && typeof window !== 'undefined') {
      try {
        // Try to save log to localStorage for simplicity (in a real app you might want to send to server)
        const logs = JSON.parse(localStorage.getItem('appLogs') || '[]');
        logs.push(message);
        
        // Keep only the last 1000 log entries
        if (logs.length > 1000) {
          logs.splice(0, logs.length - 1000);
        }
        
        localStorage.setItem('appLogs', JSON.stringify(logs));
      } catch (error) {
        console.error('Failed to save log to localStorage:', error);
      }
    }
  }

  debug(message: string, ...args: any[]): void {
    if (this.shouldLog('debug')) {
      const formattedMessage = this.formatMessage('DEBUG', message, args);
      this.writeToConsole('debug', message, args);
      this.writeToLog(formattedMessage);
    }
  }

  info(message: string, ...args: any[]): void {
    if (this.shouldLog('info')) {
      const formattedMessage = this.formatMessage('INFO', message, args);
      this.writeToConsole('info', message, args);
      this.writeToLog(formattedMessage);
    }
  }

  warn(message: string, ...args: any[]): void {
    if (this.shouldLog('warn')) {
      const formattedMessage = this.formatMessage('WARN', message, args);
      this.writeToConsole('warn', message, args);
      this.writeToLog(formattedMessage);
    }
  }

  error(message: string, ...args: any[]): void {
    if (this.shouldLog('error')) {
      const formattedMessage = this.formatMessage('ERROR', message, args);
      this.writeToConsole('error', message, args);
      this.writeToLog(formattedMessage);
    }
  }

  setLogLevel(level: 'debug' | 'info' | 'warn' | 'error'): void {
    this.logLevel = level;
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem('logLevel', level);
    }
  }

  getLogs(): string[] {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        return JSON.parse(localStorage.getItem('appLogs') || '[]');
      } catch {
        return [];
      }
    }
    return [];
  }

  clearLogs(): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.removeItem('appLogs');
    }
  }
}

export const logger = new Logger();