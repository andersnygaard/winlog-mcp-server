import { exec } from 'child_process';
import { promisify } from 'util';

const execPromise = promisify(exec);

/**
 * Parse Windows Event Logs
 * @param {string} logName - Name of the log (Application, System, Security, etc.)
 * @param {number} maxEvents - Maximum number of events to retrieve
 * @param {number} eventId - Optional event ID filter
 * @param {string} level - Optional level filter (Error, Warning, Information)
 * @returns {Promise<Array>} Array of event objects
 */
export async function parseWindowsLogs(logName = 'Application', maxEvents = 50, eventId = null, level = null) {
  try {
    // Build PowerShell command to get events
    let psCommand = `Get-WinEvent -LogName ${logName} -MaxEvents ${maxEvents}`;
    
    if (eventId) {
      psCommand += ` | Where-Object { $_.Id -eq ${eventId} }`;
    }
    
    if (level) {
      psCommand += ` | Where-Object { $_.LevelDisplayName -eq '${level}' }`;
    }
    
    psCommand += ` | Select-Object @{Name='TimeCreated';Expression={$_.TimeCreated.ToString('yyyy-MM-dd HH:mm:ss')}}, Id, LevelDisplayName, Message, ProviderName | ConvertTo-Json -Depth 5 -Compress`;
    
    // Execute PowerShell command
    const { stdout, stderr } = await execPromise(
      `powershell -Command "${psCommand}"`,
      { maxBuffer: 10 * 1024 * 1024 } // 10MB buffer for large outputs
    );
    
    if (stderr && !stderr.includes('No events were found')) {
      throw new Error(`PowerShell warning: ${stderr}`);
    }
    
    // Check if stdout is empty or contains error
    const trimmedOutput = stdout.trim();
    if (!trimmedOutput || trimmedOutput === '' || trimmedOutput.includes('No events were found')) {
      return [];
    }
    
    // Parse JSON output
    let events;
    try {
      events = JSON.parse(trimmedOutput);
    } catch (parseError) {
      if (trimmedOutput.includes('No events') || trimmedOutput.length === 0) {
        return [];
      }
      throw parseError;
    }
    
    const eventArray = Array.isArray(events) ? events : [events];
    
    // Filter out invalid entries
    return eventArray.filter(event => event && (event.Id || event.TimeCreated));
    
  } catch (error) {
    if (error.message.includes('No events were found')) {
      return [];
    }
    throw error;
  }
}

/**
 * Get list of available Windows Event Log names
 * @returns {Promise<Array<string>>} Array of log names
 */
export async function listAvailableLogs() {
  try {
    const psCommand = `Get-WinEvent -ListLog * | Select-Object -ExpandProperty LogName | Sort-Object | ConvertTo-Json -Compress`;
    const { stdout } = await execPromise(
      `powershell -Command "${psCommand}"`,
      { maxBuffer: 10 * 1024 * 1024 }
    );
    
    const trimmedOutput = stdout.trim();
    if (!trimmedOutput) {
      return ['Application', 'System', 'Security']; // Default fallback
    }
    
    const logs = JSON.parse(trimmedOutput);
    return Array.isArray(logs) ? logs : [logs];
  } catch (error) {
    // Fallback to common log names
    return ['Application', 'System', 'Security'];
  }
}

