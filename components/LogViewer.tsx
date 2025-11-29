import { logger } from '../services/logger';

interface LogViewerProps {
  onClose: () => void;
}

export const LogViewer: React.FC<LogViewerProps> = ({ onClose }) => {
  const logs = logger.getLogs();
  
  const handleClearLogs = () => {
    logger.clearLogs();
    window.location.reload(); // Refresh to update the display
  };
  
  const handleDownloadLogs = () => {
    const logContent = logs.join('\n');
    const blob = new Blob([logContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `frontend-logs-${new Date().toISOString().slice(0, 19)}.log`;
    document.body.appendChild(a);
    a.click();
    
    // Clean up
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-4xl h-4/5 flex flex-col bg-white rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between p-4 bg-slate-800 text-white">
          <h2 className="text-xl font-bold">Application Logs</h2>
          <div className="flex gap-2">
            <button 
              onClick={handleDownloadLogs}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm"
            >
              Download
            </button>
            <button 
              onClick={handleClearLogs}
              className="px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-sm"
            >
              Clear
            </button>
            <button 
              onClick={onClose}
              className="p-1 rounded-full hover:bg-slate-700"
            >
              ✕
            </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-auto bg-slate-900 p-4 font-mono text-sm text-slate-100">
          {logs.length > 0 ? (
            <pre className="whitespace-pre-wrap break-words">
              {logs.join('\n')}
            </pre>
          ) : (
            <p className="text-slate-400">No logs available</p>
          )}
        </div>
        
        <div className="p-3 bg-slate-100 text-xs text-slate-500 border-t">
          {logs.length} log entries • Auto-refreshed every page load
        </div>
      </div>
    </div>
  );
};